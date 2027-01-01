import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import pg from "pg";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PHOTOS_SOURCE_DIR = path.join(ROOT, "seed", "photos");
const PHOTO_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

// Every seeded account shares one simple dev password.
const DEV_PASSWORD = "1234567890";

const AUTHOR = {
  handle: "copenhagen-local",
  displayName: "Maja Holm",
  email: "copenhagen-local@example.com",
  password: DEV_PASSWORD,
};

// Extra accounts created alongside the demo author.
const EXTRA_USERS = [
  {
    handle: "zana-ap",
    displayName: "Zana AP",
    email: "zana.ap@coding.dev",
    password: DEV_PASSWORD,
  },
];

const GUIDE = {
  title: "Copenhagen: A Weekend by the Water",
  description:
    "A slow, walkable weekend through Copenhagen — harbor mornings, candlelit cellars, and the quiet corners locals keep to themselves.",
  isPublic: true,
};

const PLACES = [
  {
    slug: "nyhavn",
    name: "Nyhavn",
    address: "Nyhavn, 1051 København K, Denmark",
    category: "Waterfront",
    rating: 4.7,
    lat: 55.6799,
    lng: 12.591,
    notes:
      "Arrive before nine to see the painted gabled houses without the tour groups. Take the harbor bus from the end of the canal to Refshaleøen for the best cheap view of the city.",
  },
  {
    slug: "tivoli-gardens",
    name: "Tivoli Gardens",
    address: "Vesterbrogade 3, 1630 København V, Denmark",
    category: "Park",
    rating: 4.6,
    lat: 55.6736,
    lng: 12.5681,
    notes:
      "Go at dusk when the thousands of lanterns come on. Skip the big rides and walk the lake path — the 19th-century wooden roller coaster is worth watching, not riding.",
  },
  {
    slug: "round-tower",
    name: "Round Tower",
    address: "Købmagergade 52A, 1150 København K, Denmark",
    category: "Architecture",
    rating: 4.5,
    lat: 55.6812,
    lng: 12.5758,
    notes:
      "The spiral brick ramp was built so a horse could pull books to the library at the top. Climb it slowly — the view from the 17th-century observatory is the reward.",
  },
  {
    slug: "black-diamond",
    name: "The Black Diamond",
    address: "Søren Kierkegaards Plads 1, 1221 København K, Denmark",
    category: "Architecture",
    rating: 4.5,
    lat: 55.6739,
    lng: 12.5822,
    notes:
      "The Royal Danish Library's glossy black granite extension leans over the harbor. Go inside for the atrium and the reading room, then walk the waterfront path toward Christianshavn.",
  },
  {
    slug: "designmuseum",
    name: "Designmuseum Danmark",
    address: "Bredgade 68, 1260 København K, Denmark",
    category: "Museum",
    rating: 4.5,
    lat: 55.6866,
    lng: 12.5928,
    notes:
      "Danish chairs, ceramics and textiles in a former 18th-century hospital. The gift shop alone is worth the visit, and the courtyard café is a calm break from Bredgade.",
  },
  {
    slug: "smk-gallery",
    name: "SMK Gallery",
    address: "Sølvgade 48-50, 1307 København K, Denmark",
    category: "Gallery",
    rating: 4.6,
    lat: 55.6889,
    lng: 12.5764,
    notes:
      "Statens Museum for Kunst holds the national art collection, from Golden Age portraits to modern installations. The glass roof hall between the old and new buildings is a highlight.",
  },
  {
    slug: "museum-of-illusions",
    name: "Museum of Illusions",
    address: "Frederiksberggade 24, 1459 København K, Denmark",
    category: "Museum",
    rating: 4.3,
    lat: 55.6773,
    lng: 12.5704,
    notes:
      "A playful photo-stop on Strøget full of mirror rooms and optical tricks. Book a timed slot in advance and bring a friend to take the pictures.",
  },
];

function slugify(input) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  const envPath = path.join(ROOT, ".env");
  try {
    const contents = await readFile(envPath, "utf8");
    for (const rawLine of contents.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const separator = line.indexOf("=");
      if (separator === -1) continue;
      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key === "DATABASE_URL") {
        return value;
      }
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  throw new Error("DATABASE_URL is required (set it in .env or the environment).");
}

async function readPhotoFiles() {
  let entries;
  try {
    entries = await readdir(PHOTOS_SOURCE_DIR, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(
        `Missing photo folder: ${path.relative(ROOT, PHOTOS_SOURCE_DIR)}. ` +
          "Add photos named after the places (for example nyhavn.jpg) and rerun.",
      );
    }
    throw error;
  }

  const files = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const extension = path.extname(entry.name).toLowerCase();
    if (!PHOTO_EXTENSIONS.has(extension)) continue;
    files.push({
      filename: entry.name,
      extension,
      baseSlug: slugify(path.basename(entry.name, extension)),
    });
  }

  if (files.length === 0) {
    throw new Error(
      `No images found in ${path.relative(ROOT, PHOTOS_SOURCE_DIR)}. ` +
        `Supported extensions: ${[...PHOTO_EXTENSIONS].join(", ")}.`,
    );
  }

  files.sort((a, b) => a.filename.localeCompare(b.filename));

  const slugsByLength = [...PLACES]
    .sort((a, b) => b.slug.length - a.slug.length)
    .map((place) => place.slug);

  for (const file of files) {
    const matchedSlug =
      slugsByLength.find((slug) => file.baseSlug === slug) ??
      slugsByLength.find((slug) => file.baseSlug.startsWith(`${slug}-`));

    if (!matchedSlug) {
      throw new Error(
        `Photo "${file.filename}" does not match any seeded place. ` +
          `Rename it after one of: ${PLACES.map((p) => p.slug).join(", ")}.`,
      );
    }

    file.placeSlug = matchedSlug;
  }

  return files;
}

async function loadPhotoData(files) {
  for (const file of files) {
    file.data = await readFile(path.join(PHOTOS_SOURCE_DIR, file.filename));
    file.mimeType = MIME_TYPES[file.extension];
    file.storagePath = `photos/${file.filename}`;
  }
}

async function main() {
  const databaseUrl = await loadDatabaseUrl();
  const photoFiles = await readPhotoFiles();

  await loadPhotoData(photoFiles);

  const pool = new pg.Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    await client.query("begin");

    // Clear all existing seed/test rows. Children first, users last.
    await client.query("delete from storage.objects");
    await client.query("delete from public.photos");
    await client.query("delete from public.places");
    await client.query("delete from public.guides");
    await client.query("delete from public.users");

    const userResult = await client.query(
      `insert into public.users (handle, display_name, email, password_hash)
       values ($1, $2, $3, $4)
       returning id`,
      [
        AUTHOR.handle,
        AUTHOR.displayName,
        AUTHOR.email,
        bcrypt.hashSync(AUTHOR.password, 10),
      ],
    );
    const userId = userResult.rows[0].id;

    for (const user of EXTRA_USERS) {
      await client.query(
        `insert into public.users (handle, display_name, email, password_hash)
         values ($1, $2, $3, $4)`,
        [
          user.handle,
          user.displayName,
          user.email,
          bcrypt.hashSync(user.password, 10),
        ],
      );
    }

    await client.query("select set_config('app.user_id', $1, true)", [userId]);

    const guideResult = await client.query(
      `insert into public.guides (user_id, title, description, is_public)
       values ($1, $2, $3, $4)
       returning id, slug`,
      [userId, GUIDE.title, GUIDE.description, GUIDE.isPublic],
    );
    const guideId = guideResult.rows[0].id;

    const placeIdsBySlug = new Map();
    let photoCount = 0;

    for (let index = 0; index < PLACES.length; index += 1) {
      const place = PLACES[index];
      const placeResult = await client.query(
        `insert into public.places (
           guide_id, name, address, notes, rating, category, sort_order, location
         )
         values (
           $1, $2, $3, $4, $5, $6, $7,
           ST_SetSRID(ST_MakePoint($8, $9), 4326)::geography
         )
         returning id`,
        [
          guideId,
          place.name,
          place.address,
          place.notes,
          place.rating,
          place.category,
          index,
          place.lng,
          place.lat,
        ],
      );
      const placeId = placeResult.rows[0].id;
      placeIdsBySlug.set(place.slug, placeId);

      const placePhotos = photoFiles.filter((file) => file.placeSlug === place.slug);
      for (let photoIndex = 0; photoIndex < placePhotos.length; photoIndex += 1) {
        const photo = placePhotos[photoIndex];
        await client.query(
          `insert into public.photos (place_id, storage_path, caption, sort_order)
           values ($1, $2, $3, $4)`,
          [
            placeId,
            photo.storagePath,
            placePhotos.length > 1
              ? `${place.name} (${photoIndex + 1})`
              : place.name,
            photoIndex,
          ],
        );
        await client.query(
          `insert into storage.objects (path, mime_type, data, byte_size)
           values ($1, $2, $3, $4)
           on conflict (path) do update
             set mime_type = excluded.mime_type,
                 data = excluded.data,
                 byte_size = excluded.byte_size`,
          [
            photo.storagePath,
            photo.mimeType,
            photo.data,
            photo.data.byteLength,
          ],
        );
        photoCount += 1;
      }
    }

    const coverPhoto = photoFiles[0];
    if (coverPhoto) {
      await client.query(
        `update public.guides set cover_photo_url = $1 where id = $2`,
        [coverPhoto.storagePath, guideId],
      );
    }

    await client.query("commit");

    console.log(
      `Seeded author "${AUTHOR.handle}", guide "${guideResult.rows[0].slug}" ` +
        `(${GUIDE.isPublic ? "public" : "private"}), ${PLACES.length} places, ` +
        `and ${photoCount} photos from ${path.relative(ROOT, PHOTOS_SOURCE_DIR)} ` +
        "into Postgres storage.",
    );
    console.log(
      `Seeded ${EXTRA_USERS.length + 1} user(s) with the dev password ` +
        `"${DEV_PASSWORD}": ${[AUTHOR, ...EXTRA_USERS]
          .map((user) => user.email)
          .join(", ")}.`,
    );
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
