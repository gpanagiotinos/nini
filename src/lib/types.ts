import type { Category, ItemStatus, Priority } from "./catalog";
import type { Requirements } from "./requirements";
import type { Specs } from "./specs";

export type List = {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  requirements: Requirements;
};

export type Member = {
  user_id: string;
  display_name: string | null;
};

export type ReadStatus = "none" | "done" | "partial" | "failed";

export type Item = {
  id: string;
  list_id: string;
  added_by: string | null;
  category: Category;
  checklist_key: string | null;
  title: string;
  url: string | null;
  image_url: string | null;
  shop: string | null;
  brand: string | null;
  price: number | null;
  currency: string | null;
  status: ItemStatus;
  priority: Priority;
  notes: string | null;
  specs: Specs;
  read_status: ReadStatus;
  read_at: string | null;
  created_at: string;
};

export const ITEM_COLUMNS =
  "id, list_id, added_by, category, checklist_key, title, url, image_url, shop, brand, price, currency, status, priority, notes, specs, read_status, read_at, created_at";
