export function authorised(req: Request): boolean {
  const need = process.env.APP_PASSWORD;
  if (!need) return false; // refuse to run without a password set
  return req.headers.get("x-app-password") === need;
}
