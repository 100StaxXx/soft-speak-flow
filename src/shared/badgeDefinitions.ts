// Stable definitions. Secret entries are sent to the client only after earning.
export const BADGE_DEFINITIONS = [
  {
    "id": "cosmiq_badge_01_01",
    "category": "Questcraft",
    "name": "Trail of Sparks",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 50
      },
      {
        "measure": "days",
        "target": 20
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "50 completed quests; 20 different days."
  },
  {
    "id": "cosmiq_badge_01_02",
    "category": "Questcraft",
    "name": "Hundredfold",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 100
      },
      {
        "measure": "days",
        "target": 40
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "100 completed quests; 40 different days."
  },
  {
    "id": "cosmiq_badge_01_03",
    "category": "Questcraft",
    "name": "Long Road Home",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 500
      },
      {
        "measure": "days",
        "target": 180
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "500 completed quests; 180 different days."
  },
  {
    "id": "cosmiq_badge_01_04",
    "category": "Questcraft",
    "name": "Priority Keeper",
    "filter": {
      "kind": "quest",
      "flag": "priority"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Completed quests: 30 different days. Mark each quest as a top priority."
  },
  {
    "id": "cosmiq_badge_01_05",
    "category": "Questcraft",
    "name": "The Finisher",
    "filter": {
      "kind": "quest",
      "minSubtasks": 3
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "20 completed quests. Each quest has at least 3 completed subtasks."
  },
  {
    "id": "cosmiq_badge_01_06",
    "category": "Questcraft",
    "name": "Small Steps, Real Distance",
    "filter": {
      "kind": "quest",
      "maxMinutes": 15
    },
    "conditions": [
      {
        "measure": "count",
        "target": 40
      },
      {
        "measure": "days",
        "target": 30
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "40 completed quests; 30 different days. Each quest planned for 1\u201315 minutes."
  },
  {
    "id": "cosmiq_badge_01_07",
    "category": "Questcraft",
    "name": "Many Ways Forward",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "categories",
        "target": 3
      },
      {
        "measure": "count",
        "target": 150
      },
      {
        "measure": "days",
        "target": 60
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed quests: 3 categories; 150 completed quests; 60 different days."
  },
  {
    "id": "cosmiq_badge_01_08",
    "category": "Questcraft",
    "name": "Right on Time",
    "filter": {
      "kind": "quest",
      "flag": "onTime"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 60
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed quests: 60 different days. Complete on its scheduled date."
  },
  {
    "id": "cosmiq_badge_01_09",
    "category": "Questcraft",
    "name": "Seasoned Adventurer",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 250
      },
      {
        "measure": "months",
        "target": 6
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "250 completed quests; 6 different months."
  },
  {
    "id": "cosmiq_badge_01_10",
    "category": "Questcraft",
    "name": "A Year of Doing",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "months",
        "target": 12
      },
      {
        "measure": "count",
        "target": 365
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Completed quests: 12 different months; 365 completed quests."
  },
  {
    "id": "cosmiq_badge_02_01",
    "category": "Rituals & Rhythm",
    "name": "A Rhythm of Your Own",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "span",
        "target": 56
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "30 completed ritual occurrences; at least 56 days between first and latest activity. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_02",
    "category": "Rituals & Rhythm",
    "name": "Twice Is Enough",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "weeks2",
        "target": 12
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 12 weeks with activity on at least 2 days. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_03",
    "category": "Rituals & Rhythm",
    "name": "Three to Grow",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "weeks3",
        "target": 12
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 12 weeks with activity on at least 3 days. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_04",
    "category": "Rituals & Rhythm",
    "name": "Four Corners",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "weeks4",
        "target": 12
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 12 weeks with activity on at least 4 days. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_05",
    "category": "Rituals & Rhythm",
    "name": "Weekend Weaver",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "weekendWeeks",
        "target": 16
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Completed ritual occurrences: 16 weeks with a weekend completion. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_06",
    "category": "Rituals & Rhythm",
    "name": "Monthly Lantern",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "months",
        "target": 6
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 6 different months. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_07",
    "category": "Rituals & Rhythm",
    "name": "Season After Season",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "months",
        "target": 9
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 9 different months. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_08",
    "category": "Rituals & Rhythm",
    "name": "Steady Craft",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "count",
        "target": 100
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "100 completed ritual occurrences; at least 180 days between first and latest activity. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_09",
    "category": "Rituals & Rhythm",
    "name": "Room for Rest",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "weeks2",
        "target": 24
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed ritual occurrences: 24 weeks with activity on at least 2 days. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_02_10",
    "category": "Rituals & Rhythm",
    "name": "Long-Term Rhythm",
    "filter": {
      "kind": "ritual",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "months",
        "target": 12
      },
      {
        "measure": "count",
        "target": 100
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Completed ritual occurrences: 12 different months; 100 completed ritual occurrences. Use the same ritual; weeks do not need to be consecutive."
  },
  {
    "id": "cosmiq_badge_03_01",
    "category": "Campaigns & Milestones",
    "name": "Pathfinder",
    "filter": {
      "kind": "campaign",
      "minDuration": 14,
      "minMilestones": 3
    },
    "conditions": [
      {
        "measure": "count",
        "target": 3
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "3 completed campaigns. Each campaign lasts at least 14 days and has 3 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_02",
    "category": "Campaigns & Milestones",
    "name": "Long Arc",
    "filter": {
      "kind": "campaign",
      "minDuration": 56,
      "minMilestones": 8
    },
    "conditions": [
      {
        "measure": "count",
        "target": 1
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "1 completed campaigns. Each campaign lasts at least 56 days and has 8 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_03",
    "category": "Campaigns & Milestones",
    "name": "Ninety-Day Navigator",
    "filter": {
      "kind": "campaign",
      "minDuration": 90,
      "minMilestones": 8
    },
    "conditions": [
      {
        "measure": "count",
        "target": 1
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "1 completed campaigns. Each campaign lasts at least 90 days and has 8 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_04",
    "category": "Campaigns & Milestones",
    "name": "Five Chapters Forward",
    "filter": {
      "kind": "campaign",
      "minDuration": 14,
      "minMilestones": 3
    },
    "conditions": [
      {
        "measure": "count",
        "target": 5
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "5 completed campaigns. Each campaign lasts at least 14 days and has 3 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_05",
    "category": "Campaigns & Milestones",
    "name": "Milestone Maker",
    "filter": {
      "kind": "milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      },
      {
        "measure": "entities",
        "target": 4
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "20 completed campaign milestones; 4 different campaigns."
  },
  {
    "id": "cosmiq_badge_03_06",
    "category": "Campaigns & Milestones",
    "name": "Landmark Builder",
    "filter": {
      "kind": "milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 50
      },
      {
        "measure": "entities",
        "target": 8
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "50 completed campaign milestones; 8 different campaigns."
  },
  {
    "id": "cosmiq_badge_03_07",
    "category": "Campaigns & Milestones",
    "name": "Measured Progress",
    "filter": {
      "kind": "measured_milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 12
      },
      {
        "measure": "entities",
        "target": 3
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "12 completed milestones with a recorded numeric target; 3 different campaigns."
  },
  {
    "id": "cosmiq_badge_03_08",
    "category": "Campaigns & Milestones",
    "name": "Half-Year Hero",
    "filter": {
      "kind": "campaign",
      "minDuration": 180,
      "minMilestones": 12
    },
    "conditions": [
      {
        "measure": "count",
        "target": 1
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "1 completed campaigns. Each campaign lasts at least 180 days and has 12 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_09",
    "category": "Campaigns & Milestones",
    "name": "Beyond the First Goal",
    "filter": {
      "kind": "campaign",
      "minDuration": 28,
      "minMilestones": 3
    },
    "conditions": [
      {
        "measure": "count",
        "target": 10
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "10 completed campaigns. Each campaign lasts at least 28 days and has 3 completed milestones."
  },
  {
    "id": "cosmiq_badge_03_10",
    "category": "Campaigns & Milestones",
    "name": "A Shelf of Adventures",
    "filter": {
      "kind": "campaign"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      },
      {
        "measure": "span",
        "target": 365
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "20 completed campaigns; at least 365 days between first and latest activity."
  },
  {
    "id": "cosmiq_badge_04_01",
    "category": "Reading & Learning",
    "name": "Three Books, Three Worlds",
    "filter": {
      "kind": "finish",
      "category": "learning",
      "tag": "book"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 3
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in learning (book): 3 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_02",
    "category": "Reading & Learning",
    "name": "Well-Read Wanderer",
    "filter": {
      "kind": "finish",
      "category": "learning",
      "tag": "book"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 12
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Finished projects in learning (book): 12 different projects; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_03",
    "category": "Reading & Learning",
    "name": "A Thousand Pages",
    "filter": {
      "kind": "progress",
      "category": "learning",
      "tag": "pages"
    },
    "conditions": [
      {
        "measure": "amount",
        "target": 1000
      },
      {
        "measure": "days",
        "target": 30
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Saved progress updates in learning (pages): 1000 pages of recorded total progress; 30 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_04",
    "category": "Reading & Learning",
    "name": "Chapter Keeper",
    "filter": {
      "kind": "progress",
      "category": "learning",
      "tag": "chapters"
    },
    "conditions": [
      {
        "measure": "amount",
        "target": 100
      },
      {
        "measure": "entities",
        "target": 5
      },
      {
        "measure": "days",
        "target": 30
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Saved progress updates in learning (chapters): 100 chapters of recorded total progress; 5 different projects; 30 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_05",
    "category": "Reading & Learning",
    "name": "Shelf Explorer",
    "filter": {
      "kind": "session",
      "category": "learning",
      "tag": "book"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 10
      },
      {
        "measure": "days",
        "target": 40
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in learning (book): 10 different projects; 40 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_06",
    "category": "Reading & Learning",
    "name": "Curious for a Season",
    "filter": {
      "kind": "session",
      "category": "learning"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 40
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "40 logged activity sessions in learning; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_07",
    "category": "Reading & Learning",
    "name": "Learning by Doing",
    "filter": {
      "kind": "session",
      "category": "learning",
      "tag": "practice"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "days",
        "target": 20
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "30 logged activity sessions in learning (practice); 20 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_08",
    "category": "Reading & Learning",
    "name": "Course Collector",
    "filter": {
      "kind": "finish",
      "category": "learning",
      "tag": "course"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 3
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in learning (course): 3 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_09",
    "category": "Reading & Learning",
    "name": "Words Across Worlds",
    "filter": {
      "kind": "session",
      "category": "learning",
      "tag": "language"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 60
      },
      {
        "measure": "span",
        "target": 120
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in learning (language): 60 different days; at least 120 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_04_10",
    "category": "Reading & Learning",
    "name": "A Year of Curiosity",
    "filter": {
      "kind": "session",
      "category": "learning"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in learning: 12 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_01",
    "category": "Movement & Recovery",
    "name": "Move Your Way",
    "filter": {
      "kind": "session",
      "category": "movement"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 40
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement: 40 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_02",
    "category": "Movement & Recovery",
    "name": "Built with Patience",
    "filter": {
      "kind": "session",
      "category": "movement",
      "tag": "strength"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 60
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Logged activity sessions in movement (strength): 60 different days; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_03",
    "category": "Movement & Recovery",
    "name": "Open-Air Adventurer",
    "filter": {
      "kind": "session",
      "category": "movement",
      "tag": "outdoors"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in movement (outdoors): 30 different days; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_04",
    "category": "Movement & Recovery",
    "name": "A Little More Room",
    "filter": {
      "kind": "session",
      "category": "movement",
      "tag": "mobility"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 50
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement (mobility): 50 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_05",
    "category": "Movement & Recovery",
    "name": "Recovery Is Training",
    "filter": {
      "kind": "session",
      "category": "movement",
      "tag": "recovery"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement (recovery): 30 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_06",
    "category": "Movement & Recovery",
    "name": "Many Ways to Move",
    "filter": {
      "kind": "session",
      "category": "movement"
    },
    "conditions": [
      {
        "measure": "tags",
        "target": 4
      },
      {
        "measure": "days",
        "target": 60
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement: 4 activity types; 60 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_07",
    "category": "Movement & Recovery",
    "name": "Your Own Pace",
    "filter": {
      "kind": "session",
      "category": "movement"
    },
    "conditions": [
      {
        "measure": "weeks2",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement: 12 weeks with activity on at least 2 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_08",
    "category": "Movement & Recovery",
    "name": "Back in Motion",
    "filter": {
      "kind": "session",
      "category": "movement"
    },
    "conditions": [
      {
        "measure": "months",
        "target": 6
      },
      {
        "measure": "days",
        "target": 60
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement: 6 different months; 60 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_09",
    "category": "Movement & Recovery",
    "name": "A Year in Motion",
    "filter": {
      "kind": "session",
      "category": "movement"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in movement: 12 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_05_10",
    "category": "Movement & Recovery",
    "name": "Practice Becomes Skill",
    "filter": {
      "kind": "finish",
      "category": "movement",
      "tag": "skill"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 3
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Finished projects in movement (skill): 3 different projects; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_01",
    "category": "Kitchen & Craft",
    "name": "Kitchen Regular",
    "filter": {
      "kind": "session",
      "category": "cooking"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "days",
        "target": 20
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "30 logged activity sessions in cooking; 20 different days; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_02",
    "category": "Kitchen & Craft",
    "name": "Twenty Recipes",
    "filter": {
      "kind": "session",
      "category": "cooking"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 20
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in cooking: 20 different projects; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_03",
    "category": "Kitchen & Craft",
    "name": "Signature Dish",
    "filter": {
      "kind": "session",
      "category": "cooking",
      "sameEntity": true
    },
    "conditions": [
      {
        "measure": "sameEntityCount",
        "target": 20
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Log 20 sessions on the same recipe, spanning at least 84 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_04",
    "category": "Kitchen & Craft",
    "name": "Kitchen Explorer",
    "filter": {
      "kind": "session",
      "category": "cooking"
    },
    "conditions": [
      {
        "measure": "tags",
        "target": 4
      },
      {
        "measure": "entities",
        "target": 20
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in cooking: 4 activity types; 20 different projects; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_05",
    "category": "Kitchen & Craft",
    "name": "Future-You Feast",
    "filter": {
      "kind": "session",
      "category": "cooking",
      "tag": "meal_prep"
    },
    "conditions": [
      {
        "measure": "weeks",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in cooking (meal prep): 12 different weeks. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_06",
    "category": "Kitchen & Craft",
    "name": "Made from Scratch",
    "filter": {
      "kind": "session",
      "category": "cooking",
      "tag": "from_scratch"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "30 logged activity sessions in cooking (from scratch); at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_07",
    "category": "Kitchen & Craft",
    "name": "Patient Baker",
    "filter": {
      "kind": "session",
      "category": "cooking",
      "tag": "baking"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in cooking (baking): 30 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_08",
    "category": "Kitchen & Craft",
    "name": "Recipe Notebook",
    "filter": {
      "kind": "finish",
      "category": "cooking"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 25
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Finished projects in cooking: 25 different projects; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_09",
    "category": "Kitchen & Craft",
    "name": "A Table for More",
    "filter": {
      "kind": "session",
      "category": "cooking",
      "tag": "shared_meal"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in cooking (shared meal): 12 different days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_06_10",
    "category": "Kitchen & Craft",
    "name": "Six-Month Kitchen",
    "filter": {
      "kind": "session",
      "category": "cooking"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 6
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in cooking: 6 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_01",
    "category": "Creativity & Making",
    "name": "Studio Regular",
    "filter": {
      "kind": "session",
      "category": "creative",
      "tag": "visual_art"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 40
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in creative (visual art): 40 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_02",
    "category": "Creativity & Making",
    "name": "Five Finished Stories",
    "filter": {
      "kind": "finish",
      "category": "creative",
      "tag": "writing"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 5
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in creative (writing): 5 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_03",
    "category": "Creativity & Making",
    "name": "The Long Practice",
    "filter": {
      "kind": "session",
      "category": "creative"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 60
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "60 logged activity sessions in creative; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_04",
    "category": "Creativity & Making",
    "name": "Music in the Making",
    "filter": {
      "kind": "session",
      "category": "creative",
      "tag": "music"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 50
      },
      {
        "measure": "span",
        "target": 120
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in creative (music): 50 different days; at least 120 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_05",
    "category": "Creativity & Making",
    "name": "Made by Hand",
    "filter": {
      "kind": "finish",
      "category": "creative",
      "tag": "craft"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 8
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in creative (craft): 8 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_06",
    "category": "Creativity & Making",
    "name": "Many Mediums",
    "filter": {
      "kind": "finish",
      "category": "creative"
    },
    "conditions": [
      {
        "measure": "tags",
        "target": 4
      },
      {
        "measure": "entities",
        "target": 8
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in creative: 4 activity types; 8 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_07",
    "category": "Creativity & Making",
    "name": "A Body of Work",
    "filter": {
      "kind": "finish",
      "category": "creative"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 20
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Finished projects in creative: 20 different projects; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_08",
    "category": "Creativity & Making",
    "name": "Words Take Shape",
    "filter": {
      "kind": "session",
      "category": "creative",
      "tag": "writing"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 60
      },
      {
        "measure": "span",
        "target": 120
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in creative (writing): 60 different days; at least 120 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_09",
    "category": "Creativity & Making",
    "name": "Portfolio Builder",
    "filter": {
      "kind": "finish",
      "category": "creative"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 12
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Finished projects in creative: 12 different projects; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_07_10",
    "category": "Creativity & Making",
    "name": "A Year of Making",
    "filter": {
      "kind": "session",
      "category": "creative"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in creative: 12 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_01",
    "category": "Home & Everyday Life",
    "name": "Space to Breathe",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "declutter"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 20
      },
      {
        "measure": "span",
        "target": 56
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in home care (declutter): 20 different days; at least 56 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_02",
    "category": "Home & Everyday Life",
    "name": "Quiet Foundations",
    "filter": {
      "kind": "session",
      "category": "home"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 60
      },
      {
        "measure": "span",
        "target": 112
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "60 logged activity sessions in home care; at least 112 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_03",
    "category": "Home & Everyday Life",
    "name": "Life Admin Legend",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "admin"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 20
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in home care (admin): 20 different days; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_04",
    "category": "Home & Everyday Life",
    "name": "Fixer of Little Things",
    "filter": {
      "kind": "finish",
      "category": "home",
      "tag": "repair"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 5
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished projects in home care (repair): 5 different projects. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_05",
    "category": "Home & Everyday Life",
    "name": "Growing Something",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "garden"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 40
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in home care (garden): 40 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_06",
    "category": "Home & Everyday Life",
    "name": "Room by Room",
    "filter": {
      "kind": "finish",
      "category": "home",
      "tag": "organize"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 6
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Finished projects in home care (organize): 6 different projects; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_07",
    "category": "Home & Everyday Life",
    "name": "Ready for the Week",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "preparation"
    },
    "conditions": [
      {
        "measure": "weeks",
        "target": 16
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in home care (preparation): 16 different weeks. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_08",
    "category": "Home & Everyday Life",
    "name": "Taking Care of Things",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "maintenance"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 5
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Logged activity sessions in home care (maintenance): 5 different projects; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_09",
    "category": "Home & Everyday Life",
    "name": "Everything Has a Place",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "organize"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 40
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in home care (organize): 40 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_08_10",
    "category": "Home & Everyday Life",
    "name": "Home Through the Seasons",
    "filter": {
      "kind": "session",
      "category": "home"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in home care: 12 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_01",
    "category": "Connection & Shared Journeys",
    "name": "Keep in Touch",
    "filter": {
      "kind": "session",
      "category": "connection"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 24
      },
      {
        "measure": "span",
        "target": 84
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in connection: 24 different days; at least 84 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_02",
    "category": "Connection & Shared Journeys",
    "name": "Time Well Shared",
    "filter": {
      "kind": "session",
      "category": "connection",
      "tag": "shared_activity"
    },
    "conditions": [
      {
        "measure": "weeks",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in connection (shared activity): 12 different weeks. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_03",
    "category": "Connection & Shared Journeys",
    "name": "Helping Hands",
    "filter": {
      "kind": "session",
      "category": "connection",
      "tag": "help"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 15
      },
      {
        "measure": "span",
        "target": 70
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in connection (help): 15 different days; at least 70 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_04",
    "category": "Connection & Shared Journeys",
    "name": "Part of Something",
    "filter": {
      "kind": "session",
      "category": "connection",
      "tag": "community"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 8
      },
      {
        "measure": "span",
        "target": 120
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in connection (community): 8 different days; at least 120 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_05",
    "category": "Connection & Shared Journeys",
    "name": "A Good Listener",
    "filter": {
      "kind": "session",
      "category": "connection",
      "tag": "listening"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 12
      },
      {
        "measure": "span",
        "target": 56
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in connection (listening): 12 different days; at least 56 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_06",
    "category": "Connection & Shared Journeys",
    "name": "Friendship in Seasons",
    "filter": {
      "kind": "session",
      "category": "connection",
      "tag": "shared_activity"
    },
    "conditions": [
      {
        "measure": "months",
        "target": 6
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in connection (shared activity): 6 different months. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_07",
    "category": "Connection & Shared Journeys",
    "name": "A Year of Connection",
    "filter": {
      "kind": "session",
      "category": "connection"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 12
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Logged activity sessions in connection: 12 months with activity on at least 4 days. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_09_08",
    "category": "Connection & Shared Journeys",
    "name": "Better Together",
    "filter": {
      "kind": "joint_milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 5
      },
      {
        "measure": "span",
        "target": 28
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "5 your completed, accepted shared milestones; at least 28 days between first and latest activity."
  },
  {
    "id": "cosmiq_badge_09_09",
    "category": "Connection & Shared Journeys",
    "name": "Shared Landmarks",
    "filter": {
      "kind": "joint_milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      },
      {
        "measure": "entities",
        "target": 3
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "20 your completed, accepted shared milestones; 3 different campaigns."
  },
  {
    "id": "cosmiq_badge_09_10",
    "category": "Connection & Shared Journeys",
    "name": "A Long Way Together",
    "filter": {
      "kind": "joint_milestone"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Discovery",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "30 your completed, accepted shared milestones; at least 180 days between first and latest activity."
  },
  {
    "id": "cosmiq_badge_10_01",
    "category": "Guide & Reflection",
    "name": "Know Your Weather",
    "filter": {
      "kind": "check_in"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Completed check-ins: 30 different days."
  },
  {
    "id": "cosmiq_badge_10_02",
    "category": "Guide & Reflection",
    "name": "Hundred Honest Mornings",
    "filter": {
      "kind": "check_in"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 100
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed check-ins: 100 different days."
  },
  {
    "id": "cosmiq_badge_10_03",
    "category": "Guide & Reflection",
    "name": "A Season of Reflection",
    "filter": {
      "kind": "reflection"
    },
    "conditions": [
      {
        "measure": "weeks",
        "target": 20
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Saved evening reflections: 20 different weeks."
  },
  {
    "id": "cosmiq_badge_10_04",
    "category": "Guide & Reflection",
    "name": "Morning Lantern",
    "filter": {
      "kind": "check_in"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 180
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Completed check-ins: 180 different days."
  },
  {
    "id": "cosmiq_badge_10_05",
    "category": "Guide & Reflection",
    "name": "Looking Back to Grow",
    "filter": {
      "kind": "reflection"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 40
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Saved evening reflections: 40 different days."
  },
  {
    "id": "cosmiq_badge_10_06",
    "category": "Guide & Reflection",
    "name": "Small Things, Noticed",
    "filter": {
      "kind": "gratitude"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 50
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Evening reflections with gratitude: 50 different days."
  },
  {
    "id": "cosmiq_badge_10_07",
    "category": "Guide & Reflection",
    "name": "A Regular Pause",
    "filter": {
      "kind": "reflection"
    },
    "conditions": [
      {
        "measure": "monthDays4",
        "target": 6
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Saved evening reflections: 6 months with activity on at least 4 days."
  },
  {
    "id": "cosmiq_badge_10_08",
    "category": "Guide & Reflection",
    "name": "Room to Reflect",
    "filter": {
      "kind": "reflection"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 100
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Saved evening reflections: 100 different days."
  },
  {
    "id": "cosmiq_badge_10_09",
    "category": "Guide & Reflection",
    "name": "Half a Year of Honesty",
    "filter": {
      "kind": "check_in"
    },
    "conditions": [
      {
        "measure": "monthDays8",
        "target": 6
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed check-ins: 6 months with activity on at least 8 days."
  },
  {
    "id": "cosmiq_badge_10_10",
    "category": "Guide & Reflection",
    "name": "A Year of Checking In",
    "filter": {
      "kind": "check_in"
    },
    "conditions": [
      {
        "measure": "monthDays8",
        "target": 12
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Completed check-ins: 12 months with activity on at least 8 days."
  },
  {
    "id": "cosmiq_badge_11_01",
    "category": "Story & Companion",
    "name": "Twenty Nights of Wonder",
    "filter": {
      "kind": "episode_read"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "20 finished episodes."
  },
  {
    "id": "cosmiq_badge_11_02",
    "category": "Story & Companion",
    "name": "A Hundred Pages of You",
    "filter": {
      "kind": "episode_read"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 100
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "100 finished episodes."
  },
  {
    "id": "cosmiq_badge_11_03",
    "category": "Story & Companion",
    "name": "Choose Your Own Way",
    "filter": {
      "kind": "episode_choice"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 20
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "20 episodes with a saved choice."
  },
  {
    "id": "cosmiq_badge_11_04",
    "category": "Story & Companion",
    "name": "Across the Arcs",
    "filter": {
      "kind": "episode_read"
    },
    "conditions": [
      {
        "measure": "entities",
        "target": 4
      },
      {
        "measure": "count",
        "target": 40
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Finished episodes: 4 different story arcs; 40 finished episodes."
  },
  {
    "id": "cosmiq_badge_11_05",
    "category": "Story & Companion",
    "name": "A Story for Every Season",
    "filter": {
      "kind": "episode_read"
    },
    "conditions": [
      {
        "measure": "months",
        "target": 12
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Finished episodes: 12 different months."
  },
  {
    "id": "cosmiq_badge_11_06",
    "category": "Story & Companion",
    "name": "Growing Together",
    "filter": {
      "kind": "evolution"
    },
    "conditions": [
      {
        "measure": "maxAmount",
        "target": 3
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Watched companion reveals: watch the form 3 reveal."
  },
  {
    "id": "cosmiq_badge_11_07",
    "category": "Story & Companion",
    "name": "A Companion for the Ages",
    "filter": {
      "kind": "evolution"
    },
    "conditions": [
      {
        "measure": "maxAmount",
        "target": 6
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Watched companion reveals: watch the form 6 reveal."
  },
  {
    "id": "cosmiq_badge_11_08",
    "category": "Story & Companion",
    "name": "The Seventh Form",
    "filter": {
      "kind": "evolution"
    },
    "conditions": [
      {
        "measure": "maxAmount",
        "target": 7
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Watched companion reveals: watch the form 7 reveal."
  },
  {
    "id": "cosmiq_badge_11_09",
    "category": "Story & Companion",
    "name": "One Hundred Hellos",
    "filter": {
      "kind": "companion_day"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 100
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Mastery",
    "requirement": "Recorded companion interactions: 100 different days."
  },
  {
    "id": "cosmiq_badge_11_10",
    "category": "Story & Companion",
    "name": "A Year Beside You",
    "filter": {
      "kind": "companion_day"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 180
      },
      {
        "measure": "age",
        "target": 365
      }
    ],
    "visibility": "Visible",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Recorded companion interactions: 180 different days; a companion at least 365 days old."
  },
  {
    "id": "cosmiq_badge_12_01",
    "category": "Secret Discoveries",
    "name": "The Scenic Route",
    "filter": {
      "kind": "quest"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 1000
      },
      {
        "measure": "span",
        "target": 365
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "1000 completed quests; at least 365 days between first and latest activity."
  },
  {
    "id": "cosmiq_badge_12_02",
    "category": "Secret Discoveries",
    "name": "Slow Magic",
    "filter": {
      "kind": "quest",
      "maxMinutes": 15
    },
    "conditions": [
      {
        "measure": "count",
        "target": 200
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "200 completed quests; at least 180 days between first and latest activity. Each quest planned for 1\u201315 minutes."
  },
  {
    "id": "cosmiq_badge_12_03",
    "category": "Secret Discoveries",
    "name": "A Garden of Days",
    "filter": {
      "kind": "session",
      "category": "home",
      "tag": "garden"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 100
      },
      {
        "measure": "span",
        "target": 365
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Logged activity sessions in home care (garden): 100 different days; at least 365 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_12_04",
    "category": "Secret Discoveries",
    "name": "The Quiet Epic",
    "filter": {
      "kind": "campaign",
      "minDuration": 365,
      "minMilestones": 12
    },
    "conditions": [
      {
        "measure": "count",
        "target": 1
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "1 completed campaigns. Each campaign lasts at least 365 days and has 12 completed milestones."
  },
  {
    "id": "cosmiq_badge_12_05",
    "category": "Secret Discoveries",
    "name": "The Rest Is History",
    "filter": {
      "kind": "session",
      "category": "movement",
      "tag": "recovery"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 60
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Logged activity sessions in movement (recovery): 60 different days; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_12_06",
    "category": "Secret Discoveries",
    "name": "One Small Thing",
    "filter": {
      "kind": "quest",
      "maxMinutes": 15
    },
    "conditions": [
      {
        "measure": "months",
        "target": 12
      },
      {
        "measure": "days",
        "target": 180
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Completed quests: 12 different months; 180 different days. Each quest planned for 1\u201315 minutes."
  },
  {
    "id": "cosmiq_badge_12_07",
    "category": "Secret Discoveries",
    "name": "Domestic Dragon",
    "filter": {
      "kind": "session",
      "category": "home",
      "species": "dragon"
    },
    "conditions": [
      {
        "measure": "days",
        "target": 30
      },
      {
        "measure": "span",
        "target": 56
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Challenge",
    "requirement": "Logged activity sessions in home care: 30 different days; at least 56 days between first and latest activity. With a dragon companion. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_12_08",
    "category": "Secret Discoveries",
    "name": "An Unexpected Renaissance",
    "filter": {
      "kind": "finish",
      "categories": [
        "learning",
        "cooking",
        "creative"
      ]
    },
    "conditions": [
      {
        "measure": "categories",
        "target": 3
      },
      {
        "measure": "entities",
        "target": 15
      },
      {
        "measure": "span",
        "target": 180
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Finished projects: 3 categories; 15 different projects; at least 180 days between first and latest activity. Uses your private progress log."
  },
  {
    "id": "cosmiq_badge_12_09",
    "category": "Secret Discoveries",
    "name": "The Longest Chapter",
    "filter": {
      "kind": "campaign"
    },
    "conditions": [
      {
        "measure": "count",
        "target": 30
      },
      {
        "measure": "span",
        "target": 730
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "30 completed campaigns; at least 730 days between first and latest activity."
  },
  {
    "id": "cosmiq_badge_12_10",
    "category": "Secret Discoveries",
    "name": "Quietly Legendary",
    "filter": {
      "kind": "ritual"
    },
    "conditions": [
      {
        "measure": "months",
        "target": 24
      },
      {
        "measure": "count",
        "target": 200
      }
    ],
    "visibility": "Secret",
    "version": 1,
    "difficulty": "Legendary",
    "requirement": "Completed ritual occurrences: 24 different months; 200 completed ritual occurrences."
  }
] as const;
export type CollectionBadge = typeof BADGE_DEFINITIONS[number];
export type CollectionCategory = CollectionBadge["category"];
