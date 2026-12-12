# Output

`arcvault_triage_output.json` holds the 10 records from the final run (12 December 2026), merged from the three runs in `runs/`:

| File in `runs/` | Channel | Records |
|---|---|---|
| `arcvault_triage_2026-12-12_12-24-53.json` | Gmail | sample #1 |
| `arcvault_triage_2026-12-12_12-30-55.json` | Support portal | sample #2 |
| `arcvault_triage_2026-12-12_12-32-23.json` | Manual run | samples #3, #4, #5 + 5 edge cases |

The same records are in the [Google Sheet](https://docs.google.com/spreadsheets/d/1acxaAG1nluqyfnNJbgZJPrVFDY7cHcGHzofObhen-9w/edit?usp=sharing) (All Requests tab; escalated ones also in Escalations), and the original files are in the [Drive folder](https://drive.google.com/drive/folders/10cHgOJFcqM0QqgqYCE2NdxUYVp-bMpIT?usp=sharing).

Note: the Gmail trigger picked up the sample #1 email twice (about 4 minutes apart), so the Sheet and the Drive folder have one extra copy of it. Only the first copy is in the merged file. See `docs/AI_FIXES.md` (#17).
