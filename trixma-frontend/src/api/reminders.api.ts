import { api } from './client';

export type ReminderKind = 'before_due' | 'after_due';

export interface ReminderRule {
  id: string;
  userId: string;
  kind: ReminderKind;
  daysOffset: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReminderInput {
  kind: ReminderKind;
  daysOffset: number;
  active?: boolean;
}

export type UpdateReminderInput = Partial<CreateReminderInput>;

export async function listReminders(): Promise<ReminderRule[]> {
  const { data } = await api.get<ReminderRule[]>('/reminders');
  return data;
}

export async function createReminder(input: CreateReminderInput): Promise<ReminderRule> {
  const { data } = await api.post<ReminderRule>('/reminders', input);
  return data;
}

export async function updateReminder(id: string, input: UpdateReminderInput): Promise<ReminderRule> {
  const { data } = await api.patch<ReminderRule>(`/reminders/${id}`, input);
  return data;
}

export async function deleteReminder(id: string): Promise<{ id: string }> {
  const { data } = await api.delete<{ id: string }>(`/reminders/${id}`);
  return data;
}
