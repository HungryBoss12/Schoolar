# Beyond SAT import

NEEDS REVIEW: the repo has no official Beyond SAT export. Schoolar accepts the canonical JSON below, plus a few Digital SAT-style aliases. Those aliases are compatibility guesses until a real export is mapped.

Sample fixture: [`samples/beyondsat-sample.json`](../samples/beyondsat-sample.json). The questions are original placeholders, not official SAT items.

## Shape

```json
{
  "title": "SAT Practice 1",
  "description": "Optional",
  "modules": {
    "ebrw_m1": {
      "duration_seconds": 1920,
      "passages": [{ "id": "p1", "title": "Passage", "text": "..." }],
      "questions": [
        {
          "id": "1",
          "prompt": "Question text",
          "kind": "mcq",
          "options": ["A", "B", "C", "D"],
          "answer": "B"
        }
      ]
    },
    "ebrw_m2": {},
    "math_m1": {},
    "math_m2": {}
  }
}
```

## Alias mapping

| Incoming field | Canonical field |
| --- | --- |
| `passages[].stimulus` | `passages[].text` |
| `questions[].choices` | `questions[].options` |
| `questions[].correct_answer` | `questions[].answer` |
| `kind` `spr`, `grid-in`, or `grid_in` | `short` |
| `questions[].explanation` | stored on the payload question only |

`choices` may be strings or objects with `text` / `label`. Answers stay in `test_answer_keys` and never enter `test_sections.payload`.

## Mapping

| JSON field | Stored in |
| --- | --- |
| `title`, `description` | `tests.title`, `tests.description` |
| `modules.ebrw_m1` ... `math_m2` | `test_sections.section_key` |
| `duration_seconds` | `test_sections.duration_seconds` |
| `passages`, `questions` without `answer` | `test_sections.payload` |
| `questions[].answer` or `correct_answer` | `test_answer_keys.answer_key[question.id]` |

Save is blocked if a module is missing, a question has no id/prompt, ids repeat, or any answer is empty.
