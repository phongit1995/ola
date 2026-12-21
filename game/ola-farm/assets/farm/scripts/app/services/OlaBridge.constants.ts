/** Mirrors packages/shared/src/constants/arcadeBridge.ts; the Cocos project cannot import the monorepo package. */
export const OLA_BRIDGE_SOURCE = { Game: 'ola-game', Host: 'ola-host' } as const;

export const OLA_BRIDGE_EVENT = {
  Ready: 'ready',
  Exit: 'exit',
  GetToken: 'get_token',
  Token: 'token',
  KenUpdated: 'ken_updated',
  RefreshUser: 'refresh_user',
} as const;

/** How long the host may stay silent before the player is asked whose farm to open. */
export const TOKEN_TIMEOUT_MS = 8000;
/** The host may miss a request while it is still mounting, so a silent one is asked again. */
export const TOKEN_RETRY_MS = 2000;
