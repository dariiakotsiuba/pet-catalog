// Практична 14. Найпростіший сервер на вбудованому модулі http (без залежностей).
// Варіант 12 «Каталог домашніх тварин»:
//   GET /api/pets         - весь локальний каталог тварин (JSON);
//   GET /api/pets/random  - випадкова тварина зі списку (заміна Dog CEO random image);
//   GET /api/pets/:id     - одна тварина за id або 404.
// Крім API, сервер роздає статичні файли клієнта (index.html, CSS, JS, фото) з батьківської
// теки проєкту - клієнт і API працюють на одному origin, тому CORS не потрібен.
// Практична 15: заголовки безпеки (nosniff, X-Frame-Options, Referrer-Policy).

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, ".."); // корінь клієнтської частини
const pets = JSON.parse(
  fs.readFileSync(path.join(__dirname, "data", "pets.json"), "utf-8"),
);

// MIME-типи статичних файлів
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// Відповідь у форматі JSON з правильним Content-Type і статус-кодом
function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

// ---- API ----
function handleApi(req, res, url) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Метод не підтримується" });
  }

  // GET /api/pets - весь каталог
  if (url.pathname === "/api/pets") {
    return sendJson(res, 200, pets);
  }

  // GET /api/pets/random - випадкова тварина.
  // Необов'язковий ?exclude=id - не повторювати тварину, яку клієнт уже показує.
  if (url.pathname === "/api/pets/random") {
    const exclude = Number(url.searchParams.get("exclude"));
    const pool =
      pets.length > 1 ? pets.filter((pet) => pet.id !== exclude) : pets;
    if (pool.length === 0) {
      return sendJson(res, 404, { error: "Каталог порожній" });
    }
    const pet = pool[Math.floor(Math.random() * pool.length)];
    return sendJson(res, 200, pet);
  }

  // GET /api/pets/:id - одна тварина або 404
  const match = url.pathname.match(/^\/api\/pets\/([^/]+)$/);
  if (match) {
    const pet = pets.find((p) => String(p.id) === match[1]);
    if (!pet) {
      return sendJson(res, 404, {
        error: `Тварину з id ${match[1]} не знайдено`,
      });
    }
    return sendJson(res, 200, pet);
  }

  // Будь-який інший шлях /api/... - 404 з JSON-повідомленням
  return sendJson(res, 404, { error: "Не знайдено" });
}

// ---- статичні файли ----
function handleStatic(req, res, url) {
  let filePath;
  try {
    filePath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Некоректна адреса");
  }
  if (filePath === "/") filePath = "/index.html";

  const fullPath = path.normalize(path.join(PUBLIC_DIR, filePath));
  const serverDir = path.join(PUBLIC_DIR, "server");

  // Не виходимо за межі теки проєкту (../) і не віддаємо код самого сервера
  if (
    !fullPath.startsWith(PUBLIC_DIR + path.sep) ||
    fullPath.startsWith(serverDir + path.sep)
  ) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Доступ заборонено");
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Файл не знайдено");
    }
    const type =
      MIME[path.extname(fullPath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  // Практична 15: заголовки безпеки для всіх відповідей
  //   nosniff - браузер не «вгадує» тип файлу (JSON не виконається як скрипт);
  //   X-Frame-Options - сторінку не можна вбудувати в чужий <iframe> (clickjacking);
  //   Referrer-Policy - адреса сторінки не передається стороннім сайтам.
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");

  const url = new URL(req.url, `http://${req.headers.host}`);
  console.log(`${req.method} ${url.pathname}${url.search}`);

  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    handleApi(req, res, url);
  } else if (req.method === "GET") {
    handleStatic(req, res, url);
  } else {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Метод не підтримується");
  }
});

server.listen(PORT, () => {
  console.log(`Сервер запущено на http://localhost:${PORT}`);
});
