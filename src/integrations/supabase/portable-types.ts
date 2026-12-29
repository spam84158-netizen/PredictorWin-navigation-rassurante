import type { Database as Base } from "./types";
type Proof = Base["public"]["Tables"]["proofs"];
export type Database = Omit<Base, "public"> & { public: Omit<Base["public"], "Tables"> & { Tables: Omit<Base["public"]["Tables"], "proofs"> & { proofs: Omit<Proof, "Row" | "Insert" | "Update"> & { Row: Proof["Row"] & { video_url: string | null }; Insert: Proof["Insert"] & { video_url?: string | null }; Update: Proof["Update"] & { video_url?: string | null } } } } };
