# Learning Quest File Format

`*.learningquest` files are UTF-8 JSON documents. The extension identifies a Learning Quest export; JSON remains the underlying encoding.

## Required top-level fields

```json
{
  "format": "learningquest",
  "schemaVersion": "1.0.0",
  "metadata": {
    "title": "Python Backend Developer",
    "description": "A practical backend learning path",
    "learningGoal": "Become a Python backend developer",
    "currentLevel": "intermediate",
    "targetOutcome": "Prepare for backend interviews",
    "createdAt": "2026-12-08T10:30:00.000Z"
  },
  "preferences": {
    "rewards": [
      { "title": "Chinese food", "description": "After completing a module" }
    ]
  },
  "modules": [
    {
      "id": "stable-module-id",
      "title": "Python Fundamentals",
      "description": "Core Python concepts",
      "order": 1,
      "tasks": [
        { "title": "Install Python and verify the interpreter from a terminal" },
        { "title": "Write and run a small program using variables and functions" }
      ],
      "topics": [
        {
          "id": "stable-topic-id",
          "title": "Variables and Data Types",
          "description": "Understand Python data types",
          "order": 1,
          "estimatedMinutes": 60,
          "resources": [{ "title": "Python docs", "url": "https://docs.python.org/" }],
          "exercises": [{ "title": "Practice variables", "description": "Create and inspect values" }],
          "completionCriteria": ["Can explain primitive types"],
          "notes": "Review string immutability"
        }
      ]
    }
  ]
}
```

## Limits

- Maximum file size: 700 KB
- Maximum 49 modules
- Each module must contain 1 to 25 topics
- Each module supports up to 100 checkable tasks; a track supports up to 300
- Track title: 1-80 characters
- Module title: 1-160 characters
- Topic title: 1-300 characters
- Maximum 50 resources per topic
- Maximum 100 rewards

## Field behavior

`preferences.rewards` and `modules[].tasks` default to empty arrays. Each task title becomes an initially incomplete dashboard step stored in Supabase. For older files without module tasks, import creates steps from topic exercises, or from topic titles when exercises are absent. Optional metadata and topic fields default to absent/empty values during import. Stable IDs are preserved when valid; new IDs are generated during a duplicate import.

Resource URLs must be valid URLs. Dates use ISO-8601. Module and topic ordering starts at 1 and must be sequential.

## Versioning

`schemaVersion` is a semantic format version. Future versions must add explicit migration logic. The importer must reject unsupported versions rather than silently discarding data.
