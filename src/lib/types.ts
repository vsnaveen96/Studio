export interface Event {
  id: string;
  title: string;
  description: string;
  date: string; // ISO string
  repeat: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'about';
  repeatAbout?: string;
  notification: boolean;
  alarm: boolean;
  isBirthday?: boolean;
}
