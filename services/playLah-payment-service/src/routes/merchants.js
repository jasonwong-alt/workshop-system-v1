import { MERCHANTS } from '../merchants.js';

export default async function merchantRoutes(app) {
  // GET /merchants -> used by the UI's merchant dropdown
  app.get('/merchants', async () => ({ merchants: MERCHANTS }));
}
