import { createHash, timingSafeEqual } from 'node:crypto';
import { RequestError, answerRequest, claudeRequestToken, requestForClaude } from './_lib/claude-requests.js';
import { database } from './_lib/db.js';
import { HttpError, header, readJsonBody, requestUrl, sendJson, withApiErrors } from './_lib/http.js';

// Used only by the claude-request skill, in a run of Mason's cloud scheduled
// task, through scripts/claude-request.mjs (docs/implementation-operations.md,
// "Tell Claude"). Its token, CLAUDE_REQUEST_TOKEN, is not CAR_SEARCH_TOKEN and
// opens nothing else: GET ?id=<n> reads one Claude request that is unanswered
// and under a day old, with the buyer's wants (no contact details, texts,
// documents, cars or prices); POST answers it, which may change lines of what
// the buyer wants and add one note to the deal's log. A request takes one answer.
export const config = { maxDuration: 15 };
const digest = value => createHash('sha256').update(value).digest();

// now: the clock, for tests.
export function claudeRequestHandler({ environment = process.env, getDatabase = database, now = () => Date.now() } = {}) {
  return withApiErrors(async (req, res) => {
    if (!['GET', 'POST'].includes(req.method)) throw new HttpError(405, 'method_not_allowed', 'Use GET, POST');
    const token = claudeRequestToken(environment);
    if (!token) throw new HttpError(503, 'service_unavailable', 'Tell Claude is not configured');
    if (!timingSafeEqual(digest(header(req, 'authorization') || ''), digest(`Bearer ${token}`))) {
      throw new HttpError(401, 'unauthorized', 'Bearer token required');
    }
    try {
      if (req.method === 'GET') {
        const id = Number(requestUrl(req).searchParams.get('id'));
        return sendJson(res, 200, { ok: true, ...await requestForClaude(getDatabase(), id, now()) });
      }
      const body = await readJsonBody(req, 16384);
      return sendJson(res, 200, { ok: true, ...await answerRequest(getDatabase(), Number(body?.id), body, now()) });
    } catch (error) {
      if (error instanceof RequestError) return sendJson(res, error.status, { ok: false, error: error.code, message: error.message });
      throw error;
    }
  });
}

export default claudeRequestHandler();
