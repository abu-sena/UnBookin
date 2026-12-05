/** Client-safe view of one notification row; mirrors `NotificationView` from the query layer. */
export type NotificationItemView = {
  id: string;
  kind: string;
  data: Record<string, string | number | boolean | null>;
  href: string | null;
  readAt: string | null;
  createdAt: string;
};
