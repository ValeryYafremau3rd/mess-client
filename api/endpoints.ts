type Id = string | number;
const segment = (id: Id) => encodeURIComponent(String(id));

export const ENDPOINTS = {
  users: {
    root: '/users',
    profile: '/users/profile',
    heartbeat: '/users/heartbeat',
    contacts: '/users/contacts',
    avatar: '/users/avatar',
    detail: (id: Id) => `/users/${segment(id)}`,
    contact: (id: Id) => `/users/contacts/${segment(id)}`,
    photo: (id: Id) => `/users/${segment(id)}/avatar`,
  },
  groups: {
    root: '/groups',
    detail: (id: Id) => `/groups/${segment(id)}`,
    grant: (id: Id) => `/groups/${segment(id)}/grant`,
    member: (id: Id, userId: Id) =>
      `/groups/${segment(id)}/members/${segment(userId)}`,
    leave: (id: Id) => `/groups/${segment(id)}/members/me`,
  },
  channels: {
    root: '/channels',
    mine: '/channels/mine',
    subscriptions: '/channels/subscriptions',
    detail: (id: Id) => `/channels/${segment(id)}`,
    subscription: (id: Id) => `/channels/${segment(id)}/subscribe`,
  },
  files: { root: '/files', detail: (id: Id) => `/files/${segment(id)}` },
};
