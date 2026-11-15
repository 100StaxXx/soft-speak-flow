import Foundation
import Capacitor
import GooglePlaces
import MapKit

@objc(NativePlacesAutocompletePlugin)
public class NativePlacesAutocompletePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativePlacesAutocompletePlugin"
    public let jsName = "NativePlacesAutocomplete"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "beginSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fetchSuggestions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "resolveSuggestion", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endSession", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getOpenSourceLicenseInfo", returnType: CAPPluginReturnPromise)
    ]

    private let sessionQueue = DispatchQueue(label: "com.cosmiq.nativePlacesAutocomplete.sessions")
    private var sessionTokens: [String: GMSAutocompleteSessionToken] = [:]

    // MapKit sessions are accessed only on the main queue.
    private var appleSessions: [String: AppleQuestPlacesSession] = [:]

    @objc public func isAvailable(_ call: CAPPluginCall) {
        call.resolve(["available": true])
    }

    @objc public func beginSession(_ call: CAPPluginCall) {
        guard GooglePlacesConfiguration.provideAPIKeyIfAvailable() != nil else {
            DispatchQueue.main.async {
                let sessionId = "apple-" + UUID().uuidString
                self.appleSessions[sessionId] = AppleQuestPlacesSession()
                call.resolve(["sessionId": sessionId])
            }
            return
        }

        let sessionId = UUID().uuidString
        let token = GMSAutocompleteSessionToken()
        sessionQueue.sync {
            sessionTokens[sessionId] = token
        }

        call.resolve(["sessionId": sessionId])
    }

    @objc public func fetchSuggestions(_ call: CAPPluginCall) {
        if let sessionId = call.getString("sessionId"), sessionId.hasPrefix("apple-") {
            DispatchQueue.main.async {
                guard let session = self.appleSessions[sessionId] else {
                    call.reject("Address search session expired")
                    return
                }
                session.fetch(call.getString("input") ?? "") { result in
                    switch result {
                    case .success(let suggestions): call.resolve(["suggestions": suggestions, "provider": "apple"])
                    case .failure(let error): call.reject("Address suggestions could not load", nil, error)
                    }
                }
            }
            return
        }
        guard let placesClient = Self.placesClient() else {
            call.reject("Google Places iOS API key is not configured")
            return
        }
        guard let sessionId = call.getString("sessionId"),
              let token = token(for: sessionId) else {
            call.reject("sessionId is required")
            return
        }

        let input = (call.getString("input") ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard input.count >= 2 else {
            call.resolve(["suggestions": []])
            return
        }

        let request = GMSAutocompleteRequest(query: input)
        request.sessionToken = token

        placesClient.fetchAutocompleteSuggestions(from: request) { results, error in
            if let error = error {
                call.reject("Failed to fetch Places suggestions", nil, error)
                return
            }

            let suggestions = (results ?? []).compactMap { suggestion -> [String: String]? in
                guard let placeSuggestion = suggestion.placeSuggestion else {
                    return nil
                }

                let placeId = placeSuggestion.placeID.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !placeId.isEmpty else {
                    return nil
                }

                let primaryText = placeSuggestion.attributedPrimaryText.string.trimmingCharacters(in: .whitespacesAndNewlines)
                let secondaryText = placeSuggestion.attributedSecondaryText?.string.trimmingCharacters(in: .whitespacesAndNewlines)
                let fullText = placeSuggestion.attributedFullText.string.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !primaryText.isEmpty || !fullText.isEmpty else {
                    return nil
                }

                var item: [String: String] = [
                    "placeId": placeId,
                    "primaryText": primaryText.isEmpty ? fullText : primaryText,
                    "fullText": fullText.isEmpty ? primaryText : fullText
                ]
                if let secondaryText, !secondaryText.isEmpty {
                    item["secondaryText"] = secondaryText
                }
                return item
            }

            call.resolve(["suggestions": suggestions, "provider": "google"])
        }
    }

    @objc public func resolveSuggestion(_ call: CAPPluginCall) {
        if let sessionId = call.getString("sessionId"), sessionId.hasPrefix("apple-") {
            DispatchQueue.main.async {
                guard let session = self.appleSessions[sessionId], let placeId = call.getString("placeId") else {
                    call.reject("Address search session expired")
                    return
                }
                session.resolve(placeId) { result in
                    switch result {
                    case .success(let location): call.resolve(["location": location, "placeId": placeId])
                    case .failure(let error): call.reject("Address could not be resolved", nil, error)
                    }
                }
            }
            return
        }
        guard let placesClient = Self.placesClient() else {
            call.reject("Google Places iOS API key is not configured")
            return
        }
        guard let sessionId = call.getString("sessionId"),
              let token = token(for: sessionId) else {
            call.reject("sessionId is required")
            return
        }
        guard let placeId = call.getString("placeId"), !placeId.isEmpty else {
            call.reject("placeId is required")
            return
        }

        let placeProperties = [
            GMSPlaceProperty.name.rawValue,
            GMSPlaceProperty.placeID.rawValue,
            GMSPlaceProperty.formattedAddress.rawValue
        ]
        let request = GMSFetchPlaceRequest(
            placeID: placeId,
            placeProperties: placeProperties,
            sessionToken: token
        )

        placesClient.fetchPlace(with: request) { place, error in
            if let error = error {
                call.reject("Failed to resolve Places suggestion", nil, error)
                return
            }
            guard let place else {
                call.reject("Place not found")
                return
            }

            let location = (place.formattedAddress ?? place.name ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !location.isEmpty else {
                call.reject("Resolved place did not include a usable location")
                return
            }

            call.resolve([
                "location": location,
                "placeId": place.placeID ?? placeId
            ])
        }
    }

    @objc public func endSession(_ call: CAPPluginCall) {
        guard let sessionId = call.getString("sessionId") else {
            call.resolve(["success": false])
            return
        }

        if sessionId.hasPrefix("apple-") {
            DispatchQueue.main.async {
                self.appleSessions.removeValue(forKey: sessionId)?.cancel()
                call.resolve(["success": true])
            }
            return
        }
        _ = sessionQueue.sync {
            sessionTokens.removeValue(forKey: sessionId)
        }
        call.resolve(["success": true])
    }

    @objc public func getOpenSourceLicenseInfo(_ call: CAPPluginCall) {
        guard GooglePlacesConfiguration.provideAPIKeyIfAvailable() != nil else {
            call.resolve(["licenseInfo": ""])
            return
        }
        call.resolve(["licenseInfo": GMSPlacesClient.openSourceLicenseInfo()])
    }

    private func token(for sessionId: String) -> GMSAutocompleteSessionToken? {
        sessionQueue.sync {
            sessionTokens[sessionId]
        }
    }

    private static func placesClient() -> GMSPlacesClient? {
        guard GooglePlacesConfiguration.provideAPIKeyIfAvailable() != nil else {
            return nil
        }
        return GMSPlacesClient.shared()
    }
}


/// Typed-address search needs no location permission or per-build API key.
/// Each query owns a completer so callbacks from superseded queries cannot replace newer results.
final class AppleQuestPlacesSession: NSObject, MKLocalSearchCompleterDelegate {
    private var completer: MKLocalSearchCompleter?
    private var completions: [String: MKLocalSearchCompletion] = [:]
    private var pending: ((Result<[[String: String]], Error>) -> Void)?
    private var timeout: DispatchWorkItem?
    private var search: MKLocalSearch?
    private var resolution: ((Result<String, Error>) -> Void)?
    private var resolutionTimeout: DispatchWorkItem?

    private var unavailable: NSError {
        NSError(domain: "Cosmiq.AddressSearch", code: 1, userInfo: [NSLocalizedDescriptionKey: "Address search unavailable"])
    }

    func fetch(_ query: String, completion: @escaping (Result<[[String: String]], Error>) -> Void) {
        finishQuery(.success([]))
        completions.removeAll()
        guard query.trimmingCharacters(in: .whitespacesAndNewlines).count >= 2 else {
            completion(.success([]))
            return
        }
        let next = MKLocalSearchCompleter()
        next.resultTypes = [.address, .pointOfInterest]
        next.delegate = self
        completer = next
        pending = completion
        let deadline = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.finishQuery(.failure(self.unavailable))
        }
        timeout = deadline
        DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: deadline)
        next.queryFragment = query
    }

    func completerDidUpdateResults(_ source: MKLocalSearchCompleter) {
        guard source === completer else { return }
        let results = source.results.prefix(6).map { item -> [String: String] in
            let id = UUID().uuidString
            completions[id] = item
            return ["placeId": id, "primaryText": item.title, "secondaryText": item.subtitle,
                    "fullText": [item.title, item.subtitle].filter { !$0.isEmpty }.joined(separator: ", ")]
        }
        finishQuery(.success(results))
    }

    func completer(_ source: MKLocalSearchCompleter, didFailWithError error: Error) {
        guard source === completer else { return }
        finishQuery(.failure(error))
    }

    private func finishQuery(_ result: Result<[[String: String]], Error>) {
        timeout?.cancel()
        timeout = nil
        completer?.delegate = nil
        completer?.cancel()
        completer = nil
        let callback = pending
        pending = nil
        callback?(result)
    }

    func resolve(_ id: String, completion: @escaping (Result<String, Error>) -> Void) {
        finishResolution(.failure(unavailable))
        guard let item = completions[id] else {
            completion(.failure(unavailable))
            return
        }
        let next = MKLocalSearch(request: MKLocalSearch.Request(completion: item))
        search = next
        resolution = completion
        let deadline = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.finishResolution(.failure(self.unavailable))
        }
        resolutionTimeout = deadline
        DispatchQueue.main.asyncAfter(deadline: .now() + 10, execute: deadline)
        next.start { [weak self, weak next] response, error in
            DispatchQueue.main.async {
                guard let self, let next, self.search === next else { return }
                if let address = response?.mapItems.first?.placemark.title, !address.isEmpty {
                    self.finishResolution(.success(address))
                } else {
                    self.finishResolution(.failure(error ?? self.unavailable))
                }
            }
        }
    }

    private func finishResolution(_ result: Result<String, Error>) {
        resolutionTimeout?.cancel()
        resolutionTimeout = nil
        search?.cancel()
        search = nil
        let callback = resolution
        resolution = nil
        callback?(result)
    }

    func cancel() {
        finishQuery(.success([]))
        finishResolution(.failure(unavailable))
        completions.removeAll()
    }
}
