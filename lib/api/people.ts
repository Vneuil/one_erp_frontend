import { apiClient } from "./client";

export interface Person {
  name: string;
  email: string;
  role: string;
  roleIds: string[];
  roleNames: string[];
}

export const peopleApi = {
  list: async () => apiClient<Person[]>("/rbac/people"),
};
