export function canResolveLink(isAuthenticated: boolean, hasInvite: boolean) {
  return isAuthenticated && hasInvite;
}
