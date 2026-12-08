# Track Prompt Template

The prompt generator is deterministic and does not call an AI service.

## Form fields

- Learning goal, 1-2000 characters
- Skill level: beginner, intermediate, advanced, or expert
- Target outcome, optional up to 2000 characters
- Personal rewards, optional up to 2000 characters

## Template behavior

The template inserts the form values and instructs the external LLM to return one downloadable `.learningquest` JSON file. It requires actionable module-level checklist tasks so imported tracks have steps that can be completed and included in live progress sharing. Topic exercises remain learning content; older files without module tasks are imported with steps derived from their exercises or topic titles.

The prompt repeats the canonical structure, version, limits, stable-ID requirements, ISO-8601 requirements, URL requirements, task-count limits, and privacy restrictions.

The Copy Prompt action copies the current template to the clipboard. Copy success/failure is reported to the user.
