# Booking assistant

**Status:** Later-release track 3 — heuristic intent → discovery (D-019); optional OpenAI when `OPENAI_API_KEY` set (D-029).  
**Not yet:** LLM provider, multi-turn memory, auto hold/confirm without user action.

## Behaviour

1. Patient (or anonymous visitor) sends a natural-language request.
2. `parseBookingIntent` extracts speciality aliases, city, “soon” urgency, optional Dr name.
3. `searchDoctors` returns approved profiles; “soon” sorts by `nextAvailableAt`.
4. UI at `/assistant` shows suggestions with Book / Profile links.

## API

`POST /api/v1/assistant/booking` `{ message, city? }` → `{ reply, intent, suggestions, searchUrl }`  
Public (discovery-only); does not create holds.

## Extending

Swap or wrap the heuristic parser with an LLM that emits the same intent shape when an API key is available. Keep booking mutations on the existing hold/confirm APIs.
