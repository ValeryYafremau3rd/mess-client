import { gql } from 'graphql-request';

export const SEARCH_USERS_QUERY = gql`
  query SearchUsers($name: String!, $limit: Int!, $cursor: [String!]) {
    searchUsers(name: $name, limit: $limit, cursor: $cursor) {
      total
      nextCursor
      data {
        id
        name
      }
    }
  }
`;

export const SEARCH_CHANNELS_QUERY = gql`
  query SearchChannels($name: String!, $limit: Int!, $cursor: [String!]) {
    searchChannels(name: $name, limit: $limit, cursor: $cursor) {
      nextCursor
      items {
        id
        name
        description
        ownerId
        ownerName
        subscriberCount
        expiresAt
      }
    }
  }
`;
