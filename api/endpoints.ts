type Id = string | number;
/**
 * Encode an identifier as one URL-safe path segment.
 *
 * @param id - Resource identifier.
 * @returns The encoded relative endpoint path.
 */
const segment = (id: Id) => encodeURIComponent(String(id));

export const ENDPOINTS = {
  users: {
    root: '/users',
    heartbeat: '/users/heartbeat',
    contacts: '/users/contacts',
    avatar: '/users/avatar',
    /**
     * Build the account profile or resource endpoint without issuing a request.
     *
     * @param id - Account identifier.
     * @returns The encoded relative endpoint path.
     */
    detail: (id: Id) => `/users/${segment(id)}`,
    /**
     * Build the account saved-contact action endpoint without issuing a request.
     *
     * @param id - Account identifier.
     * @returns The encoded relative endpoint path.
     */
    contact: (id: Id) => `/users/contacts/${segment(id)}`,
    /**
     * Build the account avatar endpoint without issuing a request.
     *
     * @param id - Account identifier.
     * @returns The encoded relative endpoint path.
     */
    photo: (id: Id) => `/users/${segment(id)}/avatar`,
  },
  groups: {
    root: '/groups',
    /**
     * Build the group profile or resource endpoint without issuing a request.
     *
     * @param id - Group identifier.
     * @returns The encoded relative endpoint path.
     */
    detail: (id: Id) => `/groups/${segment(id)}`,
    /**
     * Build the group signed membership grant endpoint without issuing a request.
     *
     * @param id - Group identifier.
     * @returns The encoded relative endpoint path.
     */
    grant: (id: Id) => `/groups/${segment(id)}/grant`,
    /**
     * Build the group member management endpoint without issuing a request.
     *
     * @param id - Group identifier.
     * @param userId - Member account identifier.
     * @returns The encoded relative endpoint path.
     */
    member: (id: Id, userId: Id) =>
      `/groups/${segment(id)}/members/${segment(userId)}`,
    /**
     * Build the group current-member removal endpoint without issuing a request.
     *
     * @param id - Group identifier.
     * @returns The encoded relative endpoint path.
     */
    leave: (id: Id) => `/groups/${segment(id)}/members/me`,
  },
  channels: {
    root: '/channels',
    mine: '/channels/mine',
    subscriptions: '/channels/subscriptions',
    /**
     * Build the channel profile or resource endpoint without issuing a request.
     *
     * @param id - Channel identifier.
     * @returns The encoded relative endpoint path.
     */
    detail: (id: Id) => `/channels/${segment(id)}`,
    /**
     * Build the channel subscription action endpoint without issuing a request.
     *
     * @param id - Channel identifier.
     * @returns The encoded relative endpoint path.
     */
    subscription: (id: Id) => `/channels/${segment(id)}/subscribe`,
  },
  files: {
    root: '/files',
    /**
     * Build the attachment download or removal endpoint without issuing a request.
     *
     * @param id - Attachment identifier.
     * @returns The encoded relative endpoint path.
     */
    detail: (id: Id) => `/files/${segment(id)}`,
  },
};
