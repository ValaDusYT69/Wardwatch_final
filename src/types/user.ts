import type { UserRole } from "./workflow";
export interface Profile { id: string; full_name: string | null; role: UserRole; department_id: string | null; phone: string | null; avatar_url: string | null; is_active?: boolean; created_at: string; updated_at: string; }
