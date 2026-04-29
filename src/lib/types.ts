export interface ComplaintRow {
  id: string;
  user_id: string;
  area_id: string | null;
  image_url: string | null;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  description: string;
  status: "pending" | "in_progress" | "resolved";
  created_at: string;
  updated_at: string;
  areas?: { name: string; cities?: { name: string } } | null;
}

export interface AreaRow {
  id: string;
  city_id: string;
  name: string;
  pincode: string | null;
}

export interface CityRow {
  id: string;
  name: string;
}

export interface ScheduleRow {
  id: string;
  area_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  waste_type: string;
}
