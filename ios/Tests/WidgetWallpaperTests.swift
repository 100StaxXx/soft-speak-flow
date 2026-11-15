import Foundation

@main
struct WidgetWallpaperTests {
    static func main() throws {
        // Decode a real wire payload, then cross midnight without a new app sync.
        let json = #"{"tasks":[],"completedCount":3,"totalCount":4,"ritualCount":2,"ritualCompleted":1,"date":"2026-10-30","updatedAt":"2026-10-30T22:00:00Z","profileWallpaperRelativePath":"WidgetBackgrounds/profile-wallpaper","profileWallpaperDateKey":"2026-10-30"}"#
        let original = try JSONDecoder().decode(WidgetTaskData.self, from: Data(json.utf8))
        let sameDay = original.forDay("2026-10-30")
        precondition(sameDay.completedCount == 3 && sameDay.totalCount == 4)
        let nextDay = original.forDay("2026-10-31")
        precondition(nextDay.tasks.isEmpty && nextDay.totalAllCount == 0 && nextDay.totalAllCompleted == 0)
        precondition(nextDay.date == "2026-10-31" && nextDay.updatedAt == nil)
        precondition(nextDay.profileWallpaperRelativePath == original.profileWallpaperRelativePath)
        precondition(nextDay.profileWallpaperDateKey == "2026-10-30") // Do not falsely label cached art as today's.
        let oldJSON = #"{"tasks":[],"completedCount":0,"totalCount":0,"date":"2026-10-30"}"#
        let legacy = try JSONDecoder().decode(WidgetTaskData.self, from: Data(oldJSON.utf8))
        precondition(legacy.forDay("2026-10-31").profileWallpaperRelativePath == nil)
        print("Widget wallpaper: same-day progress, rollover freshness, cached scenery, date honesty, and legacy payload passed.")
    }
}
