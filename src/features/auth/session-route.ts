export function sessionRoute({ ready, user, verified }: {
  ready: boolean; user: object | null; verified: boolean;
}) {
  if (!ready) return 'splash';
  if (!user) return 'auth';
  return verified ? 'tabs' : 'verify';
}
