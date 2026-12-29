/** Run once on YOUR Supabase project, after reviewing this script. */
import { createClient } from "@supabase/supabase-js";
const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
if (!url || !key) throw new Error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis côté serveur.");
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const config = { public: false, fileSizeLimit: 52428800, allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"] };
const { data, error } = await client.storage.getBucket("proofs");
if (error && !["404", "400"].includes(String(error.statusCode))) throw new Error("Lecture du bucket impossible : vérifiez les droits de votre clé serveur.");
const result = data ? await client.storage.updateBucket("proofs", config) : await client.storage.createBucket("proofs", config);
if (result.error) throw new Error("Configuration du bucket proofs impossible. Vérifiez la taille autorisée dans Storage.");
console.log("Bucket privé proofs prêt : 50 Mo/fichier ; politiques SQL à appliquer selon le README.");
