export type ReminderUnit = 'minutes' | 'hours' | 'days' | 'weeks' | 'months';

export interface Event {
  id: string;
  title: string;
  description: string;
  date: string; // ISO string
  repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'about';
  repeatAbout?: string;
  reminderEnabled: boolean;
  reminderValue?: number;
  reminderUnit?: ReminderUnit;
  alarm: boolean;
  isBirthday?: boolean;
  notificationTone?: 'default' | 'custom';
  alarmTone?: 'default' | 'custom';
  labelIds?: string[];
}

export interface Label {
  id: string;
  name: string;
  color: string;
}
