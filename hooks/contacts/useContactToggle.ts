import { QUERY_KEYS } from '@/api/query-keys.constants';
import { addContact, removeContact } from '@/api/rest/users.api';
import { CONTACT } from '@/types/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useContacts from './useContacts';

/**
 * Provide add/remove mutations based on the current saved-contact list.
 *
 * @returns A selector returning a contact action label and its mutation function.
 */
export default function useContactToggle() {
  const queryClient = useQueryClient();

  const { data: myContacts = [] } = useContacts();

  const removeMutation = useMutation({
    mutationFn: removeContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.REST.CONTACTS] });
    },
  });

  const addMutation = useMutation({
    mutationFn: addContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.REST.CONTACTS] });
    },
  });

  return {
    /**
     * Choose the add or remove action for an account based on current contact membership.
     *
     * @param id - Account identifier whose contact action should be selected.
     * @returns The action label and the appropriate mutation function.
     */
    toggleContact: function (id: number) {
      if (
        myContacts.find((contact: CONTACT) => String(contact.id) === String(id))
      ) {
        return {
          text: 'Remove',
          toggleMutation: removeMutation.mutateAsync,
        };
      }
      return {
        text: 'Add',
        toggleMutation: addMutation.mutate,
      };
    },
  };
}
