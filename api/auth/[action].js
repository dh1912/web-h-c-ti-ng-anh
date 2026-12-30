import authHandler, { config } from '../auth.js';

export { config };

export default async function handler(req, res) {
  return authHandler(req, res);
}