"use client";

/**
 * 3D танхим. Дээрээс нь харсан ерөнхий харагдацаас суудал дээр дарахад камер
 * танхим руу "нисч" орж, тэр суудлаас тайз руу харсан (first-person) дүр зургийг
 * үзүүлнэ. Тайз, хөшиг, дэлгэц, таазны гэрэл нь бодит танхимын зургаас авсан.
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { useEffect, useRef, useState } from "react";
import { BLOCKS, type Seat } from "./seats";

export type Taken = Record<string, "pending" | "paid">;
type Props = {
  taken: Taken;
  mine: string | null;
  selectedId: string | null;
  onToggle: (seat: Seat) => void;
};
type Mode = "overview" | "flying" | "pov";

/* ───────────────────────── Танхимын хэмжээ (метр) ───────────────────────── */

const DX = 0.56; // суудлын өргөний алхам
const DZ = 0.95; // эгнээний алхам
const RAKE = 0.13; // эгнээ бүрийн налуу
const Z0 = 6.5; // 1-р эгнээний зай
const AISLE = 1.2;
const HALL_W = 10.4; // танхимын хагас өргөн (тэгш өнцөгт)
const FRONT_W = HALL_W; // булан гарахгүй, тэгш өнцөгт
const ZB = 4.8; // урд хэсгийн төгсгөл
const STAGE_FRONT_Z = 3;
const PROSC_Z = 1.5; // тайзны хаалганы хана
const PROSC_HALF = 6.2;
const STAGE_H = 1.2;
const CEIL = 7.4;
const BACK_Z = Z0 + 11 * DZ + 0.8;
const STAGE_BACK_Z = -4.5; // тайзны гүн богино

type Placed = { seat: Seat; x: number; y: number; z: number };

function layout(): Placed[] {
  const out: Placed[] = [];
  const cw = BLOCKS.C.seats * DX;
  const ww = BLOCKS.L.seats * DX;
  const left0 = -(cw / 2 + AISLE + ww);
  const place = (prefix: string, x0: number, rowOffset: number) => {
    const b = BLOCKS[prefix];
    for (let r = 0; r < b.rows; r++)
      for (let s = 0; s < b.seats; s++) {
        const ri = rowOffset + r;
        out.push({
          seat: { id: `${prefix}-${r + 1}-${s + 1}`, label: b.label, row: r + 1, seat: s + 1 },
          x: x0 + (s + 0.5) * DX,
          y: ri * RAKE,
          z: Z0 + ri * DZ,
        });
      }
  };
  place("L", left0, 0);
  place("C", -cw / 2, 0);
  place("R", cw / 2 + AISLE, 0);
  place("BL", left0, 11);
  place("BR", -left0 - BLOCKS.BR.seats * DX, 11);
  return out;
}

/* ───────────────────────── Texture / материалын туслахууд ───────────────────────── */

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const std = (color: number, roughness = 0.9, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

/** Нугалаастай даавуу (хөшиг): оройн гүн сүүдэр бүхий босоо нугалаа. */
function drape(w: number, h: number, folds: number, amp: number, color: number, velvet = false) {
  const g = new THREE.PlaneGeometry(w, h, Math.max(8, Math.round(w * 16)), velvet ? 10 : 1);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / w + 0.5;
    const v = pos.getY(i) / h + 0.5; // 0 доор, 1 дээр
    let wave = Math.sin(u * folds * Math.PI * 2);
    let k = 0.5 + 0.5 * (wave * 0.5 + 0.5);
    if (velvet) {
      // Бодит хөшиг шиг: жигд бус, зөөлөн өтгөн нугалаа, доошоо тархсан
      wave = Math.sin(u * folds * Math.PI * 2 + (1 - v) * 0.9) + 0.35 * Math.sin(u * folds * 5.3 + 1.3 + v * 1.7);
      pos.setZ(i, wave * amp * (1.1 - 0.45 * v));
      k = 0.4 + 0.6 * (wave * 0.37 + 0.5);
    } else pos.setZ(i, wave * amp);
    col.set([base.r * k, base.g * k, base.b * k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(
    g,
    velvet
      ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xff7080), sheenRoughness: 0.45, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
  );
}

function box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}

function plane(w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  return m;
}

const glowTex = () =>
  canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.25, "rgba(255,255,255,0.55)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });

/* ───────────────────────── Тайз ба танхимыг бүтээх ───────────────────────── */

function buildHall() {
  const hall = new THREE.Group();
  const ceiling = new THREE.Group(); // дээрээс харахад нуугдана
  hall.add(ceiling);

  const cream = std(0xeadfc8, 0.95);
  const wall = std(0xe6dac0, 0.95);
  const wood = canvasTex(512, 512, (g) => {
    g.fillStyle = "#8a5226";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(${60 + (i % 3) * 14},${25 + (i % 2) * 8},10,0.35)`;
      g.fillRect(i * 32, 0, 30, 512);
      g.fillStyle = "rgba(0,0,0,0.5)";
      g.fillRect(i * 32 + 30, 0, 2, 512);
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
  wood.repeat.set(4, 2);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.28, metalness: 0.1 });
  const carpet = std(0x86172a, 1);

  /* Шал: налуу эгнээнүүд */
  // Шалны хивс: урд хэсэг (өргөн) ба суудлын хэсэг (хананд таарсан), ханын гадна хоосон хэсэг үлдэхгүй
  hall.add(box(2 * FRONT_W, 0.1, ZB - PROSC_Z, carpet, 0, -0.05, (PROSC_Z + ZB) / 2));
  hall.add(box(2 * HALL_W, 0.1, Z0 - DZ / 2 - ZB, carpet, 0, -0.05, (ZB + Z0 - DZ / 2) / 2));
  for (let i = 0; i < 12; i++) {
    const h = i * RAKE + 0.05;
    hall.add(box(2 * HALL_W, h, DZ, carpet, 0, h / 2 - 0.05, Z0 + i * DZ));
  }

  /* Хана */
  const woodWall = (w: number, flip: boolean) =>
    canvasTex(Math.round(w * 60), Math.round(CEIL * 60), (g) => {
      const W = w * 60;
      const H = CEIL * 60;
      g.fillStyle = "#2e1b16";
      g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 22) {
        g.fillStyle = "rgba(0,0,0,0.4)";
        g.fillRect(0, y, W, 2);
        g.fillStyle = "rgba(255,255,255,0.05)";
        g.fillRect(0, y + 3, W, 1);
      }
      g.fillStyle = "#dcb82c"; // шар диагональ зураас (бодит танхимын шиг)
      const band = (x0: number, x1: number) => {
        g.beginPath();
        g.moveTo(flip ? W - x0 : x0, H);
        g.lineTo(flip ? W - x1 : x1, H * 0.42);
        g.lineTo(flip ? W - x1 - W * 0.12 : x1 + W * 0.12, H * 0.42);
        g.lineTo(flip ? W - x0 - W * 0.17 : x0 + W * 0.17, H);
        g.fill();
      };
      band(W * 0.02, W * 0.26);
      band(W * 0.36, W * 0.58);
      band(W * 0.7, W * 0.93);
      g.fillStyle = "#f4e08a"; // дээд талын жижиг цонхнууд
      for (const f of [0.28, 0.5, 0.72]) {
        g.fillRect(W * f, H * 0.22, W * 0.07, H * 0.08);
        g.fillStyle = "rgba(255,255,255,0.2)";
        g.fillRect(W * f, H * 0.22, W * 0.07, 3);
        g.fillStyle = "#f4e08a";
      }
    });
  const frontLen = ZB - PROSC_Z;
  const rearLen = BACK_Z - ZB;
  const mkWood = (w: number, flip: boolean) => new THREE.MeshStandardMaterial({ map: woodWall(w, flip), color: 0xb4aca4, roughness: 0.5 });
  // Урд хэсэг: тайзны хоёр талын өргөн хэсэг (тугнууд, чанга яригч)
  hall.add(plane(frontLen, CEIL, wall, -FRONT_W, CEIL / 2, PROSC_Z + frontLen / 2, Math.PI / 2));
  hall.add(plane(frontLen, CEIL, wall, FRONT_W, CEIL / 2, PROSC_Z + frontLen / 2, -Math.PI / 2));
  const ret = FRONT_W - HALL_W;
  hall.add(plane(ret, CEIL, wall, -(HALL_W + ret / 2), CEIL / 2, ZB));
  hall.add(plane(ret, CEIL, wall, HALL_W + ret / 2, CEIL / 2, ZB));
  // Суудлын хэсэг: хана суудлуудад ойр
  hall.add(plane(rearLen, CEIL, mkWood(rearLen, true), -HALL_W, CEIL / 2, ZB + rearLen / 2, Math.PI / 2));
  hall.add(plane(rearLen, CEIL, mkWood(rearLen, false), HALL_W, CEIL / 2, ZB + rearLen / 2, -Math.PI / 2));
  hall.add(plane(2 * HALL_W, CEIL, mkWood(2 * HALL_W, false), 0, CEIL / 2, BACK_Z, Math.PI));
  // Тайзны хаалганы хана (хоёр тал + дээд)
  const side = FRONT_W - PROSC_HALF;
  hall.add(plane(side, CEIL, wall, -(PROSC_HALF + side / 2), CEIL / 2, PROSC_Z));
  hall.add(plane(side, CEIL, wall, PROSC_HALF + side / 2, CEIL / 2, PROSC_Z));
  const openTop = STAGE_H + 5.5;
  hall.add(plane(2 * PROSC_HALF, CEIL - openTop, cream, 0, (CEIL + openTop) / 2, PROSC_Z));
  hall.add(plane(2 * PROSC_HALF, STAGE_H, std(0x3a2a22), 0, STAGE_H / 2, PROSC_Z));
  // Тайзны гадаргуу ба доторх хана
  hall.add(box(2 * PROSC_HALF, STAGE_H, STAGE_FRONT_Z - STAGE_BACK_Z, woodMat, 0, STAGE_H / 2, (STAGE_FRONT_Z + STAGE_BACK_Z) / 2));
  hall.add(box(2 * PROSC_HALF, 0.5, 0.12, std(0x3b2314, 0.6), 0, STAGE_H / 2 - 0.45, STAGE_FRONT_Z + 0.06));
  hall.add(plane(STAGE_FRONT_Z - STAGE_BACK_Z, CEIL, std(0x2a1c1c), -PROSC_HALF, CEIL / 2, (PROSC_Z + STAGE_BACK_Z) / 2 - 0.25, Math.PI / 2));
  hall.add(plane(STAGE_FRONT_Z - STAGE_BACK_Z, CEIL, std(0x2a1c1c), PROSC_HALF, CEIL / 2, (PROSC_Z + STAGE_BACK_Z) / 2 - 0.25, -Math.PI / 2));
  hall.add(plane(2 * PROSC_HALF, CEIL, std(0xd9d4c8), 0, CEIL / 2, STAGE_BACK_Z));

  /* Цагаан арын хөшиг + дугуй бэлгэ тэмдэг */
  const back = drape(2 * PROSC_HALF - 0.4, 6.6, 15, 0.07, 0xf1ede4);
  back.position.set(0, STAGE_H + 3.3, STAGE_BACK_Z + 0.5);
  hall.add(back);

  /* Проекторын дэлгэц */
  const screenTex = canvasTex(1280, 720, (g) => {
    // "Last Christmas" киноны постер маягийн дэлгэц
    const bg = g.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, "#0a1830");
    bg.addColorStop(0.65, "#1d3f63");
    bg.addColorStop(1, "#dfe9f2");
    g.fillStyle = bg;
    g.fillRect(0, 0, 1280, 720);
    const warm = g.createRadialGradient(330, 330, 20, 330, 330, 420);
    warm.addColorStop(0, "rgba(255,170,90,0.55)");
    warm.addColorStop(1, "rgba(255,170,90,0)");
    g.fillStyle = warm;
    g.fillRect(0, 0, 1280, 720);
    // цас
    for (let i = 0; i < 140; i++) {
      const x = (i * 197) % 1280;
      const y = (i * 83) % 640;
      g.fillStyle = `rgba(255,255,255,${0.35 + ((i * 7) % 5) / 10})`;
      g.beginPath();
      g.arc(x, y, 1.5 + (i % 4), 0, 7);
      g.fill();
    }
    // гэрлийн цуваа
    g.strokeStyle = "rgba(0,0,0,0.6)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 30);
    g.quadraticCurveTo(320, 110, 640, 30);
    g.quadraticCurveTo(960, 110, 1280, 30);
    g.stroke();
    const cols = ["#ff4b4b", "#ffd24b", "#5be07a", "#59b7ff"];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * 2;
      const seg = t % 1;
      const x = (i / 24) * 1280;
      const y = 30 + 2 * 80 * seg * (1 - seg) * 1.0 + 0;
      g.fillStyle = cols[i % 4];
      g.shadowColor = cols[i % 4];
      g.shadowBlur = 18;
      g.beginPath();
      g.ellipse(x, y + 10, 8, 11, 0, 0, 7);
      g.fill();
    }
    g.shadowBlur = 0;
    // цасан ой + мод
    g.fillStyle = "#f5f9fc";
    g.beginPath();
    g.moveTo(0, 720);
    g.lineTo(0, 600);
    g.quadraticCurveTo(400, 540, 800, 610);
    g.quadraticCurveTo(1050, 650, 1280, 590);
    g.lineTo(1280, 720);
    g.fill();
    const tree = (x: number, y: number, k: number) => {
      g.fillStyle = "#12351f";
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.moveTo(x, y - 110 * k + j * 38 * k);
        g.lineTo(x - (28 + j * 16) * k, y - 40 * k + j * 38 * k + 20 * k);
        g.lineTo(x + (28 + j * 16) * k, y - 40 * k + j * 38 * k + 20 * k);
        g.fill();
      }
      g.fillStyle = "rgba(255,255,255,0.8)";
      g.beginPath();
      g.arc(x, y - 110 * k, 4 * k, 0, 7);
      g.fill();
    };
    tree(120, 610, 1.4);
    tree(240, 625, 1);
    tree(1180, 600, 1.2);
    // зүрх
    g.save();
    g.translate(330, 330);
    g.shadowColor = "#ff5a5a";
    g.shadowBlur = 50;
    g.fillStyle = "#e0243a";
    g.beginPath();
    g.moveTo(0, 90);
    g.bezierCurveTo(-170, -20, -90, -130, 0, -50);
    g.bezierCurveTo(90, -130, 170, -20, 0, 90);
    g.fill();
    g.restore();
    // гарчиг
    g.textAlign = "left";
    g.fillStyle = "#ffffff";
    g.font = "600 26px serif";
    g.fillText("M O V I E   N I G H T   P R E S E N T S", 620, 210);
    g.font = "italic 800 128px serif";
    g.shadowColor = "rgba(224,36,58,0.8)";
    g.shadowBlur = 30;
    g.fillText("Last", 620, 350);
    g.fillStyle = "#ff4d63";
    g.fillText("Christmas", 620, 480);
    g.shadowBlur = 0;
    g.fillStyle = "#ffffff";
    g.font = "bold 30px sans-serif";
    g.fillText("Тасалбараа одоо захиалаарай", 625, 545);
  });
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, color: 0xd5d8e6 });
  new THREE.TextureLoader().load("/last-christmas.jpg", (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const k = 1400 / 838 / (16 / 9); // дэлгэцэнд дүүргэж таарна
    t.repeat.set(1, k);
    t.offset.set(0, (1 - k) / 2);
    screenMat.map = t;
    screenMat.color.set(0xeceef6);
    screenMat.needsUpdate = true;
  });
  const SW = 5.5;
  const SH = (SW * 9) / 16;
  const screenY = STAGE_H + 0.75 + SH / 2;
  hall.add(plane(SW, SH, screenMat, 0, screenY, STAGE_BACK_Z + 1.2));
  hall.add(box(SW + 0.16, SH + 0.16, 0.06, std(0x0a0a10), 0, screenY, STAGE_BACK_Z + 1.16));
  const screenLight = new THREE.PointLight(0x5f6cff, 10, 22, 2);
  screenLight.position.set(0, screenY, STAGE_BACK_Z + 3.5);
  hall.add(screenLight);

  /* Хажуугийн улаан хөшиг + дээд хөшгийн даавуу (valance) */
  const cw = 2.1;
  const ch = 5.5;
  for (const s of [-1, 1]) {
    const c = drape(cw, ch, 5, 0.17, 0x4c0c1a, true);
    c.position.set(s * (PROSC_HALF - cw / 2 - 0.1), STAGE_H + ch / 2, PROSC_Z - 0.25);
    hall.add(c);
  }
  const VAL_H = 240;
  const valTex = canvasTex(2048, VAL_H, (g) => {
    // Зөөлөн, том swag-ууд: гурвалжин унжлага, ирмэг сүлжээгүй, алтан хүрээтэй
    const N = 5;
    const w = 2048 / N;
    const ov = w * 0.16;
    const bottom = (t: number) => 72 + 120 * 4 * t * (1 - t);
    for (let i = 0; i < N; i++) {
      const x0 = i * w - ov / 2;
      const x1 = (i + 1) * w + ov / 2;
      const X = (t: number) => x0 + t * (x1 - x0);
      const shape = () => {
        g.beginPath();
        g.moveTo(x0, 0);
        g.lineTo(x1, 0);
        for (let k = 0; k <= 60; k++) g.lineTo(X(1 - k / 60), bottom(1 - k / 60));
        g.closePath();
      };
      const grad = g.createLinearGradient(0, 0, 0, 200);
      grad.addColorStop(0, "#4a0a18");
      grad.addColorStop(0.55, "#7e1428");
      grad.addColorStop(1, "#58101e");
      g.save();
      shape();
      g.fillStyle = grad;
      g.fill();
      g.clip();
      for (let k = 1; k < 9; k++) {
        const t = k / 9;
        const fromX = t < 0.5 ? x0 + 6 : x1 - 6;
        g.strokeStyle = k % 2 ? "rgba(255,170,170,0.16)" : "rgba(60,0,12,0.2)";
        g.lineWidth = 20;
        g.beginPath();
        g.moveTo(fromX, 0);
        g.quadraticCurveTo((fromX + X(t)) / 2 + (t < 0.5 ? 26 : -26), bottom(t) * 0.5, X(t), bottom(t));
        g.stroke();
      }
      const sheen = g.createLinearGradient(x0, 0, x1, 0);
      sheen.addColorStop(0, "rgba(255,200,200,0)");
      sheen.addColorStop(0.5, "rgba(255,200,200,0.2)");
      sheen.addColorStop(1, "rgba(255,200,200,0)");
      g.fillStyle = sheen;
      g.fillRect(x0, 0, x1 - x0, VAL_H);
      g.restore();
      // алтан хүрээ
      const trim = (width: number, style: string | CanvasGradient, dy: number) => {
        g.strokeStyle = style;
        g.lineWidth = width;
        g.lineCap = "round";
        g.beginPath();
        for (let k = 0; k <= 60; k++) {
          const t = k / 60;
          if (k === 0) g.moveTo(X(t), bottom(t) + dy);
          else g.lineTo(X(t), bottom(t) + dy);
        }
        g.stroke();
      };
      trim(16, "rgba(0,0,0,0.25)", 4);
      const gold = g.createLinearGradient(0, 60, 0, 200);
      gold.addColorStop(0, "#f6cc5a");
      gold.addColorStop(1, "#c98f1e");
      trim(11, gold, 0);
    }
    g.fillStyle = "#6e1024"; // дээд тулгуур
    g.fillRect(0, 0, 2048, 14);
    g.fillStyle = "#e6b947";
    g.fillRect(0, 14, 2048, 5);
  });
  const valance = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * PROSC_HALF, (2 * PROSC_HALF * VAL_H) / 2048),
    new THREE.MeshStandardMaterial({ map: valTex, color: 0xb4a4a4, alphaTest: 0.5, roughness: 0.65, side: THREE.DoubleSide }),
  );
  valance.position.set(0, STAGE_H + 5.5 - (PROSC_HALF * VAL_H) / 2048 + 0.1, PROSC_Z - 0.28);
  hall.add(valance);

  /* Тайзны гэрлийн трасс, хөдөлгөөнт гэрэл, чанга яригч */
  hall.add(box(2 * PROSC_HALF - 1, 0.12, 0.12, std(0x0a0a0a, 0.5, 0.6), 0, STAGE_H + 5.75, PROSC_Z - 1.4));
  for (let i = 0; i < 9; i++) {
    const x = -PROSC_HALF + 1.2 + i * ((2 * PROSC_HALF - 2.4) / 8);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.28, 10), std(0x111111, 0.4, 0.5));
    f.position.set(x, STAGE_H + 5.58, PROSC_Z - 1.4);
    hall.add(f);
  }
  for (const x of [-4.6, 4.6]) {
    const m = box(1.1, 0.45, 0.6, std(0x0d0d10, 0.7), x, STAGE_H + 0.22, STAGE_BACK_Z + 2.9);
    m.rotation.x = -0.35;
    hall.add(m);
  }
  hall.add(box(0.6, 1.1, 0.5, std(0xb98a50, 0.6), 4.9, STAGE_H + 0.55, STAGE_BACK_Z + 3.6)); // трибун

  /* Хажуугийн хана: тугнууд, чанга яригч, гарц, улаан хөшигтэй хаалга */
  const flagTex = (kind: "mn" | "jp") =>
    canvasTex(800, 400, (g) => {
      if (kind === "jp") {
        g.fillStyle = "#f2f0ea";
        g.fillRect(0, 0, 800, 400);
        g.fillStyle = "#e0442b";
        g.beginPath();
        g.arc(400, 200, 120, 0, 7);
        g.fill();
        return;
      }
      const k = 800 / 2380;
      g.setTransform(k, 0, 0, k, 0, -206 * k);
      g.fillStyle = "#c8353b";
      g.fillRect(0, 206, 2380, 1190);
      g.fillStyle = "#2a65ad";
      g.fillRect(793, 206, 794, 1190);
      const Y = "#f7d44c";
      const R = "#c8353b";
      g.fillStyle = Y;
      g.beginPath();
      g.arc(397, 433, 50, 0, 7);
      g.fill();
      for (const [fx, fy, rx, ry] of [[397, 385, 15, 52], [374, 410, 9, 28], [420, 410, 9, 28]]) {
        g.beginPath();
        g.ellipse(fx, fy, rx, ry, 0, 0, 7);
        g.fill();
      }
      g.save();
      g.beginPath();
      g.rect(0, 605, 2380, 200);
      g.clip();
      g.beginPath();
      g.arc(397, 610, 109, 0, 7);
      g.fill();
      g.fillStyle = R;
      g.beginPath();
      g.arc(397, 572, 109, 0, 7);
      g.fill();
      g.restore();
      g.fillStyle = Y;
      g.beginPath();
      g.arc(397, 582, 80, 0, 7);
      g.fill();
      g.fillRect(178, 741, 100, 476);
      g.fillRect(515, 741, 100, 476);
      g.fillRect(297, 820, 199, 40);
      g.fillRect(297, 1098, 199, 40);
      for (const [y0, y1, yt] of [[741, 741, 800], [1158, 1158, 1217]]) {
        g.beginPath();
        g.moveTo(297, y0);
        g.lineTo(496, y1);
        g.lineTo(397, yt);
        g.closePath();
        g.fill();
      }
      g.beginPath();
      g.arc(397, 978, 99, 0, 7);
      g.fill();
      g.fillStyle = R; // инь-ян
      g.beginPath();
      g.arc(397, 978, 99, -Math.PI / 2, Math.PI / 2);
      g.closePath();
      g.fill();
      g.fillStyle = Y;
      g.beginPath();
      g.arc(397, 928.5, 49.5, 0, 7);
      g.fill();
      g.fillStyle = R;
      g.beginPath();
      g.arc(397, 1027.5, 49.5, 0, 7);
      g.fill();
      g.beginPath();
      g.arc(397, 928.5, 20, 0, 7);
      g.fill();
      g.fillStyle = Y;
      g.beginPath();
      g.arc(397, 1027.5, 20, 0, 7);
      g.fill();
    });
  const spkTex = (cols: number, rows: number) =>
    canvasTex(cols * 128, rows * 128, (g) => {
      g.fillStyle = "#151517";
      g.fillRect(0, 0, cols * 128, rows * 128);
      for (let cx = 0; cx < cols; cx++)
        for (let cy = 0; cy < rows; cy++)
          for (const [r, c] of [[54, "#222226"], [36, "#0c0c0d"], [14, "#2d2d33"]] as const) {
            g.fillStyle = c;
            g.beginPath();
            g.arc(cx * 128 + 64, cy * 128 + 64, r, 0, 7);
            g.fill();
          }
    });
  const exitTex = canvasTex(256, 100, (g) => {
    g.fillStyle = "#12c26a";
    g.fillRect(0, 0, 256, 100);
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.fillRect(8, 8, 240, 84);
    g.fillStyle = "#12c26a";
    g.fillRect(12, 12, 232, 76);
    g.strokeStyle = "#fff";
    g.fillStyle = "#fff";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.arc(64, 28, 8, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(58, 42);
    g.lineTo(76, 50);
    g.lineTo(88, 40);
    g.moveTo(66, 46);
    g.lineTo(54, 74);
    g.moveTo(74, 52);
    g.lineTo(86, 76);
    g.stroke();
    g.font = "bold 34px sans-serif";
    g.fillText("EXIT", 120, 60);
  });
  const exitSign = (x: number, y: number, z: number, ry: number, parent: THREE.Object3D = hall) => {
    const g = new THREE.Group();
    g.add(box(0.62, 0.26, 0.05, std(0xdddddd, 0.6), 0, 0, 0));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), new THREE.MeshBasicMaterial({ map: exitTex }));
    face.position.z = 0.03;
    g.add(face);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    parent.add(g);
  };
  const frameMat = std(0x9a6d2c, 0.5);
  const panelTex = canvasTex(256, 128, (g) => {
    g.fillStyle = "#3a231d";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#1d100c";
    g.lineWidth = 3;
    for (let x = 0; x <= 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, 64);
    g.lineTo(256, 64);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.05)";
    for (let x = 0; x < 256; x += 64) g.fillRect(x + 6, 6, 52, 52);
  });
  for (const [s, kind] of [[-1, "mn"], [1, "jp"]] as const) {
    const fx = s * (PROSC_HALF + 1.45);
    const wz = PROSC_Z + 0.04;
    // туг (хаалганы дээр)
    hall.add(box(2.1, 1.15, 0.05, std(0xcfcabb, 0.7), fx, 4.1, wz));
    hall.add(plane(2.0, 1.0, new THREE.MeshStandardMaterial({ map: flagTex(kind), roughness: 0.9 }), fx, 4.1, wz + 0.035));
    // улаан хөшигтэй хаалга (шалнаас)
    const door = drape(1.2, 2.5, 4, 0.07, 0x4e0e1c, true);
    door.position.set(fx, 1.28, wz + 0.1);
    hall.add(box(1.38, 2.66, 0.05, std(0xcfc6ad, 0.8), fx, 1.34, wz), door);
    // чанга яригчийн цонх (2 өндөр + 1 өргөн), доор нь хар хүрэн самбар
    const sx = s * (PROSC_HALF + 3.3);
    hall.add(box(1.65, 2.4, 0.08, frameMat, sx, 3.1, wz));
    const tall = new THREE.MeshStandardMaterial({ map: spkTex(1, 2), roughness: 0.6 });
    const wide = new THREE.MeshStandardMaterial({ map: spkTex(2, 1), roughness: 0.6 });
    hall.add(plane(0.68, 1.3, tall, sx - 0.4, 3.6, wz + 0.05));
    hall.add(plane(0.68, 1.3, tall, sx + 0.4, 3.6, wz + 0.05));
    hall.add(plane(1.5, 0.8, wide, sx, 2.4, wz + 0.05));
    hall.add(plane(1.9, 1.0, new THREE.MeshStandardMaterial({ map: panelTex, roughness: 0.7 }), sx + 0.1, 1.3, wz + 0.07));
    // хойд талын хөвөөний саарал гарц + EXIT
    const wallX = s * HALL_W;
    const rotY = s < 0 ? Math.PI / 2 : -Math.PI / 2;
    hall.add(plane(1.2, 2.3, std(0x80868a, 0.6), wallX - s * 0.04, 1.15, Z0 + 0.2, rotY));
    exitSign(wallX - s * 0.06, 2.75, Z0 + 0.2, rotY);
  }
  /* ─────── Тааз (дээрээс харахад нуугдана) ─────── */
  const ceilMat = std(0x5d4d4b, 0.9);
  ceiling.add(plane(2 * FRONT_W, BACK_Z - STAGE_BACK_Z, ceilMat, 0, CEIL, (BACK_Z + STAGE_BACK_Z) / 2, 0, Math.PI / 2));
  // Шатлалтай (soffit) крем өнгийн тааз
  const soffit = std(0xcbbd9d, 0.9);
  for (const z of [PROSC_Z + 0.6, 7.2, 13]) {
    ceiling.add(box(2 * FRONT_W, 0.7, 1.1, soffit, 0, CEIL - 0.35, z));
    const strip = box(2 * FRONT_W - 0.4, 0.04, 0.12, new THREE.MeshBasicMaterial({ color: 0xd9a24a }), 0, CEIL - 0.72, z + 0.45);
    ceiling.add(strip);
  }
  // Агааржуулагчийн кассет
  ceiling.add(box(1.5, 0.18, 1.5, std(0xd9b878, 0.4, 0.4), 0, CEIL - 0.09, 9.8));
  ceiling.add(box(1.0, 0.04, 1.0, std(0x1a1a1a), 0, CEIL - 0.2, 9.8));
  // Цэгэн гэрлүүд
  const spots: number[] = [];
  [3.6, 5.2, 9.2, 11.6, 14.6, 16.6].forEach((z, ri) => {
    for (let i = -3; i <= 3; i++) spots.push(i * 2.9 + (ri % 2) * 1.45, CEIL - 0.02, z);
  });
  const discGeo = new THREE.CircleGeometry(0.17, 20);
  discGeo.rotateX(Math.PI / 2);
  const discs = new THREE.InstancedMesh(discGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), spots.length / 3);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < spots.length / 3; i++) {
    m4.setPosition(spots[i * 3], spots[i * 3 + 1], spots[i * 3 + 2]);
    discs.setMatrixAt(i, m4);
  }
  ceiling.add(discs);
  const glow = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(spots.map((v, i) => (i % 3 === 1 ? v - 0.08 : v)), 3)),
    new THREE.PointsMaterial({
      size: 1.0,
      map: glowTex(),
      opacity: 0.65,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xfff1d6,
    }),
  );
  ceiling.add(glow);
  const amber: number[] = [];
  for (const z of [PROSC_Z + 1.1, 7.8, 13.6]) for (let x = -10; x <= 10; x += 1.7) amber.push(x, CEIL - 0.75, z);
  ceiling.add(
    new THREE.Points(
      new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(amber, 3)),
      new THREE.PointsMaterial({ size: 1.2, map: glowTex(), opacity: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xff9a14 }),
    ),
  );

  /* Гэрэлтүүлэг */
  hall.add(new THREE.HemisphereLight(0xfff0e0, 0x3a1a22, 0.75));
  hall.add(new THREE.AmbientLight(0xffffff, 0.25));
  for (const [x, z] of [[0, 4], [-6, 9], [6, 9], [0, 13], [-6, 16], [6, 16]]) {
    const l = new THREE.PointLight(0xffe6c0, 28, 0, 1.6);
    l.position.set(x, CEIL - 0.8, z);
    ceiling.add(l);
  }
  for (const x of [-4.5, 0, 4.5]) {
    const sp = new THREE.SpotLight(0xfff0d0, 75, 0, 0.55, 0.8, 1.2);
    sp.position.set(x, CEIL - 0.6, PROSC_Z - 1.5);
    sp.target.position.set(x * 0.9, STAGE_H + 2.5, STAGE_BACK_Z + 1);
    ceiling.add(sp, sp.target);
  }

  return { hall, ceiling };
}

/* ───────────────────────── React компонент ───────────────────────── */

const SEAT = {
  free: new THREE.Color(0x7e0d1a),
  chosen: new THREE.Color(0xffc233).multiplyScalar(1.6),
  taken: new THREE.Color(0x3c3c44),
  mine: new THREE.Color(0x34d399).multiplyScalar(1.3),
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Api = { back: () => void; recolor: () => void };

export default function Hall3D(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  const api = useRef<Api | null>(null);
  const [mode, setMode] = useState<Mode>("overview");
  const [label, setLabel] = useState<{ block: string; row: number; seat: number } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    propsRef.current = props;
    api.current?.recolor();
  });

  // Сонгосон суудал өөр хүнд очвол (сонголт цуцлагдвал) камер буцна.
  useEffect(() => {
    if (!props.selectedId && mode === "pov") api.current?.back();
  }, [props.selectedId, mode]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const seats = layout();
    const byId = new Map(seats.map((s, i) => [s.seat.id, i]));

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0x07060b);
    const canvas = renderer.domElement;
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none";
    el.prepend(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const { hall, ceiling } = buildHall();
    scene.add(hall);

    /* Суудлууд (instanced) */
    const N = seats.length;
    const parts: { m: THREE.InstancedMesh; place: (p: Placed) => [number, number, number] }[] = [];
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, place: (p: Placed) => [number, number, number], tinted: boolean) => {
      const m = new THREE.InstancedMesh(geo, mat, N);
      parts.push({ m, place });
      const mm = new THREE.Matrix4();
      seats.forEach((p, i) => {
        const [x, y, z] = place(p);
        mm.setPosition(x, y, z);
        m.setMatrixAt(i, mm);
        if (tinted) m.setColorAt(i, SEAT.free);
      });
      m.instanceMatrix.needsUpdate = true;
      scene.add(m);
      return m;
    };
    // Бодит танхимын шиг: бөөрөнхий оройтой зөөлөн түшлэг, зөөлөн суудал,
    // модон гар түших, хар төмөр хөл.
    const shape = new THREE.Shape();
    shape.moveTo(-0.26, 0);
    shape.lineTo(0.26, 0);
    shape.lineTo(0.235, 0.58);
    shape.bezierCurveTo(0.23, 0.72, 0.13, 0.8, 0, 0.8);
    shape.bezierCurveTo(-0.13, 0.8, -0.23, 0.72, -0.235, 0.58);
    shape.lineTo(-0.26, 0);
    const backGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 5,
      curveSegments: 14,
    });
    backGeo.translate(0, 0, -0.05);
    backGeo.rotateX(0.14);
    const cushionGeo = new RoundedBoxGeometry(0.47, 0.14, 0.46, 3, 0.055);
    const panelGeo = new RoundedBoxGeometry(0.05, 0.46, 0.5, 3, 0.022);
    const velvet = () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    // Гар түшигийн доорх даавуун хажуугийн самбар (бодит сандлын шиг)
    const tinted = [
      inst(backGeo, velvet(), (p) => [p.x, p.y + 0.5, p.z + 0.2], true),
      inst(cushionGeo, velvet(), (p) => [p.x, p.y + 0.44, p.z - 0.02], true),
      inst(panelGeo, velvet(), (p) => [p.x + 0.285, p.y + 0.44, p.z + 0.02], true),
    ];
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x6b3416, roughness: 0.4 });
    const armGeo = new RoundedBoxGeometry(0.085, 0.045, 0.54, 2, 0.018);
    const blackMat = std(0x121214, 0.45, 0.3);
    const postGeo = new RoundedBoxGeometry(0.07, 0.24, 0.16, 2, 0.02);
    const footGeo = new RoundedBoxGeometry(0.16, 0.035, 0.34, 2, 0.015);
    inst(armGeo, darkWood, (p) => [p.x + 0.285, p.y + 0.685, p.z + 0.02], false);
    inst(postGeo, blackMat, (p) => [p.x + 0.285, p.y + 0.12, p.z + 0.02], false);
    inst(footGeo, blackMat, (p) => [p.x + 0.285, p.y + 0.018, p.z + 0.02], false);
    // Мөр бүрийн зүүн захын суудлын зүүн талд мөн адил самбар, гар түш, тулгуур
    const edge = seats.filter((q) => q.seat.seat === 1);
    const edgeInst = (geo: THREE.BufferGeometry, mat: THREE.Material, place: (p: Placed) => [number, number, number]) => {
      const m = new THREE.InstancedMesh(geo, mat, edge.length);
      const mm = new THREE.Matrix4();
      edge.forEach((q, i) => {
        const [x, y, z] = place(q);
        mm.setPosition(x, y, z);
        m.setMatrixAt(i, mm);
      });
      scene.add(m);
    };
    edgeInst(panelGeo, new THREE.MeshStandardMaterial({ color: SEAT.free, roughness: 0.95 }), (p) => [p.x - 0.285, p.y + 0.44, p.z + 0.02]);
    edgeInst(armGeo, darkWood, (p) => [p.x - 0.285, p.y + 0.685, p.z + 0.02]);
    edgeInst(postGeo, blackMat, (p) => [p.x - 0.285, p.y + 0.12, p.z + 0.02]);
    edgeInst(footGeo, blackMat, (p) => [p.x - 0.285, p.y + 0.018, p.z + 0.02]);
    inst(new THREE.BoxGeometry(0.13, 0.065, 0.012), std(0xe8742a, 0.6), (p) => [p.x, p.y + 0.9, p.z + 0.33], false);

    // Өөрийн суудлыг (камерын ард) 360° харахад саад болохгүй нууна.
    let hiddenSeat = -1;
    const showSeat = (i: number, shown: boolean) => {
      if (i < 0) return;
      const mm = new THREE.Matrix4();
      const k = shown ? 1 : 0;
      for (const part of parts) {
        const [x, y, z] = part.place(seats[i]);
        mm.makeScale(k, k, k).setPosition(x, y, z);
        part.m.setMatrixAt(i, mm);
        part.m.instanceMatrix.needsUpdate = true;
      }
    };

    const recolor = () => {
      const { taken, mine, selectedId } = propsRef.current;
      seats.forEach((p, i) => {
        const id = p.seat.id;
        const c = id === mine ? SEAT.mine : id === selectedId ? SEAT.chosen : taken[id] ? SEAT.taken : SEAT.free;
        tinted.forEach((m) => m.setColorAt(i, c));
      });
      tinted.forEach((m) => {
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      });
    };
    recolor();

    /* Сонгосон / миний / заасан суудал өөрөө шаргал (ногоон) гэрэлтэнэ */
    const glowSeat = (color: number, strength: number) => {
      const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.6 });
      const g = new THREE.Group();
      const a = new THREE.Mesh(backGeo, mat);
      a.position.set(0, 0.5, 0.2);
      const b = new THREE.Mesh(cushionGeo, mat);
      b.position.set(0, 0.44, -0.02);
      const c = new THREE.Mesh(panelGeo, mat);
      c.position.set(0.285, 0.44, 0.02);
      g.add(a, b, c);
      g.scale.setScalar(1.05);
      g.visible = false;
      scene.add(g);
      return { g, mat, strength };
    };
    const glowSel = glowSeat(0xffb000, 0.95);
    const glowMine = glowSeat(0x16c47f, 0.9);
    const glowHover = glowSeat(0xffd25a, 0.6);
    const placeGlow = (o: ReturnType<typeof glowSeat>, id: string | null) => {
      const i = id ? byId.get(id) : undefined;
      o.g.visible = i !== undefined && stateMode !== "pov";
      if (i === undefined) return;
      o.g.position.set(seats[i].x, seats[i].y, seats[i].z);
      o.mat.emissiveIntensity = o.strength * (0.8 + 0.25 * Math.sin(performance.now() / 280));
    };

    /* Камерын төлөв */
    let stateMode: Mode = "overview";
    const setStateMode = (m: Mode) => {
      stateMode = m;
      setMode(m);
    };
    const T0 = new THREE.Vector3(0, 0.6, 7);
    const view = { az: 0, pol: 0.95, r: 31 };
    const pov = { idx: -1, yaw: 0, pitch: 0, base: { yaw: 0, pitch: 0 }, eye: new THREE.Vector3() };
    let aspect = 1;
    const ovFov = () => (aspect < 1 ? 58 : 40);
    const povFov = () => clamp(((2 * Math.atan(Math.tan((36 * Math.PI) / 180) / aspect)) * 180) / Math.PI, 52, 88);
    const ovPose = (v = view) => {
      const sp = Math.sin(v.pol);
      return {
        pos: new THREE.Vector3(T0.x + v.r * sp * Math.sin(v.az), T0.y + v.r * Math.cos(v.pol), T0.z + v.r * sp * Math.cos(v.az)),
        target: T0.clone(),
        fov: ovFov(),
      };
    };
    const povDir = (yaw: number, pitch: number) =>
      new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const povPose = () => ({
      pos: pov.eye.clone(),
      target: pov.eye.clone().add(povDir(pov.base.yaw + pov.yaw, pov.base.pitch + pov.pitch)),
      fov: povFov(),
    });

    type Fly = {
      t0: number;
      dur: number;
      p0: THREE.Vector3;
      c: THREE.Vector3;
      p1: THREE.Vector3;
      t0v: THREE.Vector3;
      t1v: THREE.Vector3;
      f0: number;
      f1: number;
      end: Mode;
    };
    let fly: Fly | null = null;
    let tween: { t0: number; dur: number; from: typeof view; to: typeof view } | null = null;
    const look = new THREE.Vector3();
    const startFly = (to: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, end: Mode, ctrl: THREE.Vector3, dur: number) => {
      const tgt = look.clone();
      camera.getWorldDirection(tgt);
      const cur = camera.position.clone().add(tgt.multiplyScalar(20));
      fly = {
        t0: performance.now(),
        dur,
        p0: camera.position.clone(),
        c: ctrl,
        p1: to.pos,
        t0v: cur,
        t1v: to.target,
        f0: camera.fov,
        f1: to.fov,
        end,
      };
      setStateMode("flying");
    };

    const flyTo = (p: Placed) => {
      pov.eye.set(p.x, p.y + 1.34, p.z + 0.02);
      const aim = new THREE.Vector3(p.x * 0.15, 3.4, STAGE_BACK_Z + 2).sub(pov.eye);
      pov.base.yaw = Math.atan2(aim.x, -aim.z);
      pov.base.pitch = Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) + 0.17; // зурагт шиг дээш өндийж харна
      pov.yaw = 0;
      pov.pitch = 0;
      pov.idx = byId.get(p.seat.id) ?? -1;
      const to = povPose();
      const c = new THREE.Vector3(p.x * 0.8, Math.max(camera.position.y * 0.55, 6), p.z + 9);
      tween = null;
      startFly(to, "pov", c, 2800);
      setLabel({ block: p.seat.label, row: p.seat.row, seat: p.seat.seat });
      setTip(null);
    };
    const flyBack = () => {
      if (stateMode !== "pov") return;
      showSeat(hiddenSeat, true);
      hiddenSeat = -1;
      const to = ovPose();
      const c = new THREE.Vector3(pov.eye.x * 0.8, 9, pov.eye.z + 12);
      startFly(to, "overview", c, 2400);
    };
    api.current = { back: flyBack, recolor };

    /* Эхлэх үеийн "дэлхийгээс ойртох" хөдөлгөөн */
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      aspect = w / h;
      camera.aspect = aspect;
      if (stateMode === "pov") camera.fov = povFov();
      else if (!fly) camera.fov = ovFov();
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    view.r = aspect < 1 ? 40 : 31;
    tween = {
      t0: performance.now(),
      dur: 3400,
      from: { az: 1.3, pol: 0.12, r: 95 },
      to: { ...view },
    };
    setReady(true);

    /* Суудал сонгох (дэлгэц дээрх хамгийн ойр суудал) */
    const v3 = new THREE.Vector3();
    const pick = (cx: number, cy: number, radius: number) => {
      const rect = canvas.getBoundingClientRect();
      let best = -1;
      let bd = radius;
      for (let i = 0; i < N; i++) {
        v3.set(seats[i].x, seats[i].y + 0.75, seats[i].z).project(camera);
        if (v3.z > 1) continue;
        const sx = (v3.x * 0.5 + 0.5) * rect.width;
        const sy = (-v3.y * 0.5 + 0.5) * rect.height;
        const d = Math.hypot(sx - cx, sy - cy);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };

    let hover: string | null = null;
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = false;
    let downAt = { x: 0, y: 0 };
    let pinch = 0;
    const pdist = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const local = (e: PointerEvent | MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = false;
      downAt = { x: e.clientX, y: e.clientY };
      if (pointers.size === 2) pinch = pdist();
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) {
        if (e.pointerType === "mouse" && stateMode === "overview") {
          const l = local(e);
          const i = pick(l.x, l.y, 16);
          hover = i >= 0 ? seats[i].seat.id : null;
          canvas.style.cursor = i >= 0 && !propsRef.current.taken[seats[i].seat.id] ? "pointer" : "grab";
          if (i >= 0) {
            const s = seats[i].seat;
            const st = propsRef.current.taken[s.id];
            setTip({ x: l.x, y: l.y, text: `${s.label} · ${s.row}-р эгнээ · ${s.seat}-р суудал${st ? " · захиалагдсан" : ""}` });
          } else setTip(null);
        }
        return;
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (stateMode === "flying") return;
      if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) moved = true;
      if (!moved) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (pointers.size === 2 && pinch) {
        const d = pdist();
        if (stateMode === "overview") view.r = clamp(view.r * (pinch / d), 16, 70);
        pinch = d;
        tween = null;
        return;
      }
      tween = null;
      if (stateMode === "overview") {
        view.az = clamp(view.az - dx * 0.006, -1.4, 1.4);
        view.pol = clamp(view.pol - dy * 0.005, 0.25, 1.1);
        setTip(null);
      } else {
        const k = (camera.fov * Math.PI) / 180 / canvas.clientHeight;
        pov.yaw -= dx * k; // 360° бүтэн эргэнэ
        pov.pitch = clamp(pov.pitch + dy * k, -1.2, 0.9);
      }
    };
    const onUp = (e: PointerEvent) => {
      const had = pointers.delete(e.pointerId);
      pinch = 0;
      if (!had || moved || stateMode !== "overview" || e.type === "pointercancel") return;
      const l = local(e);
      const i = pick(l.x, l.y, e.pointerType === "mouse" ? 16 : 26);
      if (i < 0) return;
      const p = seats[i];
      const { taken, selectedId, onToggle } = propsRef.current;
      if (taken[p.seat.id]) return;
      if (selectedId === p.seat.id) {
        onToggle(p.seat); // дахин дарвал сонголт цуцлагдана
        return;
      }
      onToggle(p.seat);
      flyTo(p);
    };
    const onWheel = (e: WheelEvent) => {
      if (stateMode !== "overview") return;
      e.preventDefault();
      tween = null;
      view.r = clamp(view.r * Math.exp(e.deltaY * 0.0012), 16, 70);
    };
    const onLeave = () => {
      hover = null;
      setTip(null);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") flyBack();
    };
    window.addEventListener("keydown", onKey);

    /* Үндсэн давталт */
    const p0 = new THREE.Vector3();
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      if (tween) {
        const t = clamp((now - tween.t0) / tween.dur, 0, 1);
        const e = 1 - Math.pow(1 - t, 3);
        view.az = tween.from.az + (tween.to.az - tween.from.az) * e;
        view.pol = tween.from.pol + (tween.to.pol - tween.from.pol) * e;
        view.r = tween.from.r + (tween.to.r - tween.from.r) * e;
        if (t >= 1) tween = null;
      }
      if (fly) {
        const t = clamp((now - fly.t0) / fly.dur, 0, 1);
        const e = ease(t);
        const u = 1 - e;
        p0.copy(fly.p0).multiplyScalar(u * u).addScaledVector(fly.c, 2 * u * e).addScaledVector(fly.p1, e * e);
        camera.position.copy(p0);
        const te = ease(clamp((t - 0.1) / 0.9, 0, 1));
        look.lerpVectors(fly.t0v, fly.t1v, te);
        camera.lookAt(look);
        camera.fov = fly.f0 + (fly.f1 - fly.f0) * e;
        camera.updateProjectionMatrix();
        if (t >= 1) {
          const end = fly.end;
          fly = null;
          if (end === "pov") {
            hiddenSeat = pov.idx;
            showSeat(hiddenSeat, false);
          }
          setStateMode(end);
        }
      } else if (stateMode === "pov") {
        const pose = povPose();
        camera.position.copy(pose.pos);
        camera.lookAt(pose.target);
        if (Math.abs(camera.fov - pose.fov) > 0.01) {
          camera.fov = pose.fov;
          camera.updateProjectionMatrix();
        }
      } else {
        const pose = ovPose();
        camera.position.copy(pose.pos);
        camera.lookAt(pose.target);
        if (Math.abs(camera.fov - pose.fov) > 0.01) {
          camera.fov = pose.fov;
          camera.updateProjectionMatrix();
        }
      }
      ceiling.visible = camera.position.y < CEIL - 0.4;
      const { selectedId, mine } = propsRef.current;
      placeGlow(glowSel, selectedId);
      placeGlow(glowMine, mine);
      placeGlow(glowHover, hover && hover !== selectedId && hover !== mine ? hover : null);
      renderer.render(scene, camera);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("wheel", onWheel);
      api.current = null;
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
      });
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return (
    <div
      ref={host}
      className="relative w-full select-none overflow-hidden rounded-2xl border border-white/10 bg-[#07060b]"
      style={{ height: "clamp(460px, 78vh, 780px)" }}
    >
      {!ready && <p className="absolute inset-0 flex items-center justify-center text-sm text-zinc-500">Танхимыг ачаалж байна…</p>}
      {tip && mode === "overview" && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[140%] whitespace-nowrap rounded-lg border border-white/15 bg-black/80 px-3 py-1.5 text-xs text-zinc-100"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.text}
        </div>
      )}
      {mode === "pov" && label && (
        <div className="pop absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
          <div className="rounded-xl border border-white/15 bg-black/55 px-4 py-2.5 backdrop-blur-md">
            <p className="text-[10px] uppercase tracking-[0.22em] text-amber-200/70">{label.block}</p>
            <p className="mt-0.5 text-sm font-medium text-white">
              {label.row}-р эгнээ <span className="text-white/40">·</span> {label.seat}-р суудал
            </p>
          </div>
          <button
            type="button"
            onClick={() => api.current?.back()}
            className="cursor-pointer rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-xs text-zinc-100 backdrop-blur-md transition hover:bg-white/15"
          >
            ← Буцах
          </button>
        </div>
      )}
    </div>
  );
}
