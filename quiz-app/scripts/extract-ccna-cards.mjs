#!/usr/bin/env node
// Build data/ccna-cards.json and public/ccna-cards/ from the Flackbox Anki deck
// (../Cisco-CCNA-200-301/Anki-Flashcards/*.apkg), plus the cards written here for the topics exam v2.0
// added (../Cisco-CCNA-200-301/v2-cards.json). No dependencies: an .apkg is a zip of zstd-compressed
// files around a SQLite database, and Node 24 reads both of those itself.
//
// The pictures stay out of git (see the root .gitignore), like the slides they were taken from.
//
// Safe to re-run: those two files are the source of truth and nothing in the JSON is hand-edited. The
// Anki cards keep the deck's own wording. What this file adds is the exam domain of each card, alt text
// for the pictures, and a text answer for the cards whose only answer is a picture.
//
// Usage: node scripts/extract-ccna-cards.mjs

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { zstdDecompressSync } from "node:zlib";
import { contentId } from "./dsai-common.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE = resolve(here, "..", "..", "Cisco-CCNA-200-301");
const DECKS = join(SOURCE, "Anki-Flashcards");
const OUT = resolve(here, "..", "data", "ccna-cards.json");
const PICTURES = resolve(here, "..", "public", "ccna-cards");

const DOMAINS = [
  "1.0 Network Infrastructure and Connectivity",
  "2.0 Switching and Network Access",
  "3.0 IP Routing",
  "4.0 Network Services and Security",
  "5.0 AI, and Network Operations and Management",
  "Extra (not in v2.0)", // topics the v2.0 list leaves out; CcnaCardsApp starts with this group off
];
const EXTRA = 6;

// Section -> [exam domain, title]. The deck and the slides number their sections but never name an
// exam domain, so that column is a judgment call against the 200-301 v2.0 exam topics. Moving a
// section is safe: card ids do not depend on it. Each notes page repeats its domain in its .crumb.
const SECTIONS = {
  3: [1, "Host-to-Host Communications"],
  4: [2, "The IOS Operating System"],
  5: [1, "The Transport Layer"],
  6: [1, "The Network Layer"],
  7: [1, "IP Address Classes"],
  8: [1, "Subnetting"],
  9: [1, "Ethernet"],
  10: [1, "Ethernet Connection Media"],
  11: [1, "Cisco Device Functions"],
  12: [1, "The Life of a Packet"],
  13: [1, "Troubleshooting Methodology"],
  14: [2, "Router and Switch Basics"],
  15: [4, "Cisco Device Management"],
  16: [3, "Routing Fundamentals"],
  17: [3, "Dynamic Routing Protocols"],
  18: [2, "Connectivity Troubleshooting"],
  19: [EXTRA, "RIP and EIGRP"],
  20: [3, "OSPF"],
  21: [2, "VLANs"],
  22: [2, "Inter-VLAN Routing"],
  23: [1, "DHCP"],
  24: [3, "HSRP"],
  25: [2, "Spanning Tree Protocol"],
  26: [2, "EtherChannel"],
  27: [4, "Switch Security"],
  28: [4, "Access Control Lists"],
  29: [4, "NAT"],
  30: [1, "IPv6"],
  31: [4, "Wide Area Networks"],
  32: [4, "Security Threat Landscape"],
  33: [4, "Cisco Device Security"],
  34: [5, "Network Device Management"],
  35: [EXTRA, "Quality of Service"],
  36: [1, "Cloud Computing"],
  37: [1, "Wireless Fundamentals"],
  38: [5, "Automation and Programmability"],
  39: [5, "AI and Machine Learning"],
};

// Cards whose domain is not their section's, by Anki note id.
const MOVED = {
  [EXTRA]: [
    // campus design, VTP and GLBP
    1649092664850, 1649092725641, 1649092800125, 1649092960739, 1649093064696, 1649091567995,
    1649091588641, 1649091687151, 1649091799727, 1649091864268, 1649086825171,
    // PAgP: topic 2.1 names LACP only
    1649071902742, 1649071984324, 1649072155380, 1649072178333, 1649072671014,
    // WAN links, MPLS and topologies
    1648891862384, 1648891952631, 1648892028158, 1648892610872, 1648892773627, 1648892838186,
    1648892941079, 1648893030494, 1648893116867, 1648893161214, 1648893490117, 1648893591694,
    1648893591696,
    // attacks, malware, firewalls and IPS; NTP
    1648893756048, 1648893820643, 1648893867641, 1648893905030, 1648893926091, 1648894035685,
    1648894201008, 1648894227267, 1648894274564, 1648894341243, 1648894371956, 1648981413780,
    1648981551360,
    // cloud models
    1648926221376, 1648926221379, 1648926221381, 1648926484349, 1648927502471, 1648927651252,
    1648927734638, 1648927947149, 1648928009688, 1648928036925, 1648928145443, 1648928285139,
    // data formats, SOAP and REST; SD-Access and SD-WAN
    1648984368228, 1648984454229, 1648984489429, 1648984573372, 1648992561849, 1648992589892,
    1648992646152, 1648992715789, 1648992772926, 1648992808398, 1648992856439, 1648992884445,
    1648993494752, 1648993542291, 1648993565612, 1648993622464, 1648993647333,
    // how machine learning models work
    1724500657087, 1724500746200, 1724507091065, 1724507183721, 1724507244905, 1724507296976,
    1724507381296, 1724507440264, 1724507485682, 1724507501853, 1724507538481, 1724507596850,
    1724507995700, 1724508068330, 1724508181056, 1724509134622, 1724509215869,
  ],
  3: [1649001096825, 1649002541798, 1649002670309], // wildcard masks, and the distance of RIP
};
const movedTo = new Map(Object.entries(MOVED).flatMap(([domain, ids]) => ids.map((id) => [id, Number(domain)])));

// Alt text by picture. A new picture in a later release of the deck fails the run until it has one.
const ALT = {
  "Capture.PNG": "Table of the seven OSI layers by number",
  "Screen Shot 2025-04-26 at 11.49.45.png": "The OSI model's seven layers beside the four layers of the TCP/IP stack",
  "tmpracew0sq.png": "Diagram of the TCP header",
  "tmp44vi024e.png": "Slide defining the three IP traffic types",
  "tmpf7wl3k7r.png": "Router1, 192.168.10.1, linked to Router2 on 192.168.10.0/30",
  "tmpn7cd4aix.png": "VLSM plan for 192.168.22.0/24: Sales with 28 hosts, Production with 10, Management with 8",
  "tmphr7rargf.png": "Diagram of the Ethernet frame",
  "tmpgxbhrhsa.png":
    "PC1, 192.168.1.10 and MAC 00A1.1000.000A, on the router interface 192.168.1.1, MAC 40A1.1001.140A. PC2, 192.168.1.20 and MAC 00B2.2000.000B, on the router interface 192.168.1.17, MAC 80B2.2002.280B. PC2 is sending the router an ARP Reply",
  "tmpegile38c.png": "Flowchart of the Cisco troubleshooting methodology, seven steps from top to bottom",
  "tmpw4xnzcf8.png": "Three troubleshooting methods, each drawn as an arrow along the OSI layers",
  "tmphannrxdr.png": "Family tree of the dynamic routing protocols",
  "tmp27ip5t_q.png": "Table of default administrative distances by route source",
  "tmpwlqzsxoi.png": "The four DHCP messages between a client and a DHCP server",
  "tmphfbjbg9d.png": "Four ways to connect customer routers to service provider routers",
  "tmp3jdotcc2.png": "The three NIST cloud service models",
  "paste-879eb7d20505de7b6cb4d0c8d3fe43d3a60a6a0d.jpg": "Three common generative models built on neural networks",
  "paste-82cca42ef18b97f75c264831e2f5306d5fe71e17.jpg":
    "A router connected to three offices: Sales with 20 hosts, Management with 21 and Production with 18",
  "Screen Shot 2024-03-16 at 00.44.02.png": "The 32 address bits: 1 to 8 network, 9 to 20 subnet, 21 to 32 host",
  "paste-03f0d59bdf99c3773baaa4b82b6586a8c9ceb939.jpg": "Router1 cabled directly to Router2",
  "paste-b067c5d2c13126d6b4a3690b3af498506d26ac8a.jpg": "A router cabled to a switch, and the switch to a PC",
  "paste-2204648a8b0534462dfc877eceaf53330ee0e13f.jpg":
    "Four PCs on one switch: PC1 0001.1111.000A on F0/1, PC2 0002.2222.000B on F0/2, PC3 0003.3333.000C on F0/3, PC4 0004.4444.000D on F0/4",
  "paste-33da87a49c9f0bbac08f3814c13ad4ae1efe04d3.jpg":
    "DNS-Server, 172.16.1.1, connected to the router DNS-Client, 192.168.10.1",
  "paste-e275cc11e21f046f7ae7c12c875368c1747e926f.jpg":
    "PC1, 192.168.75.250 with DNS set to 10.10.48.25, behind a router that also connects DNS-Server, 10.10.48.25, and www.flackboxlab.com, 172.16.20.11",
  "paste-de7eac2d43aef0dc0a579a80d4e10928ab7dd296.jpg":
    "PC1, 192.168.1.10 and MAC 00A1.1000.000A, and PC2, 192.168.1.20 and MAC 00B2.2000.000B, on one switch",
  "paste-f0113d4afd09aa97f98cf7b634cd84ff7dc53493.jpg":
    "PC1, 192.168.1.10/28, and PC2, 192.168.1.20/29, on either side of a router whose interfaces are 192.168.1.1/28 and 192.168.1.17/29",
  "paste-b07de0336271675600f565fa42b3a76a58c68d7e.jpg":
    "PC1, 192.168.1.10/28, and PC2, 192.168.1.20/29, on either side of a router whose interfaces are 192.168.1.1/28 and 192.168.1.17/29",
  "paste-e54e620a210e6b207f1caaae902423cdd349144a.jpg":
    "PC1, Router1, Router2, Router3 and PC2 in a line. From Router1, a ping to Router3 at 10.10.30.2 succeeds 5 times out of 5 and a ping to PC2 at 10.10.0.10 succeeds 0 times",
  "paste-cd53a6e37b8e72a236685a4ca8a7e1c22ba55e3e.jpg":
    "Router1, Router2 and Router3 in a line: 10.10.20.0/30 links Router1 to Router2, and 10.10.30.0/30 links Router2 to Router3",
  "paste-55959b528e9e56c9da7242d83fb38c6749bf1e6a.jpg":
    "Router1 show ip route: C 10.10.10.0/24 and L 10.10.10.1/32 on GigabitEthernet0/0/0, C 10.10.20.0/30 and L 10.10.20.1/32 on GigabitEthernet0/0/1, S 10.10.30.0/30 via 10.10.20.2",
  "paste-d1dcb8bc630f24c70448c310d6288a3c2d686525.jpg":
    "Two paths from R1 to R5: R1, R6, R7, R5 along the top, and R1, R2, R3, R4, R5 along the bottom",
  "paste-10f2b7a33a9556de50fae11f75a7b8710fd3f352.jpg":
    "Two paths from R1 to R5 with link costs. Top, R1 R6 R7 R5: 200, 250, 200. Bottom, R1 R2 R3 R4 R5: 150, 110, 110, 150",
  "paste-2da526f1dfd6a195dc8b8aa26dc742e56201d479.jpg":
    "Router1 10.10.1.2 to Router2 10.10.1.1, then Router2 10.10.3.1 to Router3 10.10.3.2. PC1, 10.10.2.10, is behind Router1 and PC2, 10.10.4.10, is behind Router3",
  "Screen Shot 2023-02-17 at 20.47.12.png":
    "R2 joins the DHCP server's network, as 172.16.1.254/24, to the clients' network, as 100.10.1.1/23. The clients PC0 and PC1 are 100.10.0.1/23 and 100.10.0.2/23",
  "paste-b1118796792256583fbca72e635aa926dc37bec6.jpg":
    "Five switches: Switch1 1A01.9010.100F, Switch2 2B02.8020.200E, Switch3 3C03.7030.300D, Switch4 4D04.6040.400C, Switch5 5E05.5050.500B. Switch1 links to all the others. Switch5 reaches Switch1 on F0/1 and Switch2 on F0/2",
  "paste-523abc83edd5f3db73c8eebb9d1e334d037b800e.jpg":
    "A router with G0/2 towards the Server, G0/3 towards AdminPC, G0/4 towards UserPC and G0/1 towards the service provider",
  "paste-99028f5ed0d5250bd66becc853aac571d3cabc8d.jpg":
    "New York, New Orleans, Los Angeles and Boston, with a link between every pair of routers",
  "1754901360351979900454529813559.jpeg":
    "Order of the Cisco IOS banners. On a real device, SSH shows login first and motd second, after authentication; console and telnet show motd first and login second",
  "paste-3940c598cb7e9b752f723e5db012268e26a0f708.jpg":
    "From bottom to top: CPU, RAM and NIC; hypervisor; three virtual machines, each with an operating system and an application",
  "paste-6ab9873672122225cff687172666c0ecf15b9b96.jpg":
    "From bottom to top: CPU, RAM and NIC; desktop operating system; then a hypervisor with two virtual machines, beside ordinary applications",
};

// The image-occlusion cards: note id -> [answer, what the mask hides]. In Anki the uncovered
// picture is the whole answer; here it is said in words too, for the card and for a screen reader.
const HIDDEN = {
  1647528735383: ["Application", "the name of layer 7"],
  1647528735394: ["Presentation", "the name of layer 6"],
  1647528735396: ["Physical", "the name of layer 1"],
  1647528735398: ["Network", "the name of layer 3"],
  1647528735400: ["Session", "the name of layer 5"],
  1647528735401: ["Data-Link", "the name of layer 2"],
  1647528735404: ["Transport", "the name of layer 4"],
  1647529118915: ["Application", "the TCP/IP layer that covers OSI layers 5, 6 and 7"],
  1647529118917: ["Internet", "the TCP/IP layer that matches OSI layer 3"],
  1647529118919: ["Link", "the TCP/IP layer that covers OSI layers 1 and 2"],
  1647529118922: ["Transport", "the TCP/IP layer that matches OSI layer 4"],
  1648589596341: ["Source Port (16)", "the first field, bits 0 to 15, next to Destination Port"],
  1648590174243: ["Unicast traffic", "the type sent to a single destination host"],
  1648590174246: ["Multicast traffic", "the type sent to multiple interested hosts"],
  1648590174248: ["Broadcast traffic", "the type sent to all hosts on the subnet"],
  1648710322774: ["192.168.10.2", "the address of Router2"],
  1648710322777: ["192.168.10.3", "the broadcast address of the subnet"],
  1648716965607: ["192.168.22.31", "the broadcast address of Sales, 192.168.22.0/27"],
  1648716965609: ["192.168.22.48", "the network address of Management, a /28 with broadcast address 192.168.22.63"],
  1648716965611: ["255.255.255.240 /28", "the subnet mask of Production, network 192.168.22.32, broadcast 192.168.22.47"],
  1648716965613: ["192.168.22.30", "the last usable address of Sales, 192.168.22.0/27"],
  1648716965616: ["192.168.22.49", "the first usable address of Management, a /28 with broadcast address 192.168.22.63"],
  1648716965618: ["192.168.22.33 - 192.168.22.46", "the usable range of Production, network 192.168.22.32, broadcast 192.168.22.47"],
  1648760998225: ["Destination Address", "the 6-byte field between Preamble and Source Address"],
  1648842544203: ["80B2.2002.280B", "the destination MAC address of the reply"],
  1648842544206: ["00B2.2000.000B", "the source MAC address of the reply"],
  1648845177552: ["Define Problem", "step 1, the start"],
  1648845177554: ["Analyze Information", "step 3, after Gather Information"],
  1648845177556: ["Test Hypothesis", "step 6, after Propose Hypothesis"],
  1648845177557: ["Solve Problem and Document Solution", "step 7, the end"],
  1648845177560: ["Eliminate Potential Causes", "step 4, after Analyze Information"],
  1648845177562: ["Gather Information", "step 2, after Define Problem"],
  1648845177564: ["Propose Hypothesis", "step 5, after Eliminate Potential Causes"],
  1648845306605: ["Top Down", "the method that goes from layer 7 to layer 1"],
  1648845306607: ["Bottom Up", "the method that goes from layer 1 to layer 7"],
  1648845306609: ["Divide and Conquer", "the method that starts in the middle and goes both ways"],
  1649061048207: ["Exterior Gateway Protocols (EGPs)", "the family beside the Interior Gateway Protocols, which holds BGP"],
  1649061048210: ["Link State", "the type that holds OSPF and IS-IS"],
  1649061048212: ["EIGRP", "the advanced protocol in the same type as RIP"],
  1649061048214: ["Distance Vector", "the type that holds RIP"],
  1649061769257: ["110", "the distance of OSPF"],
  1649061769259: ["Connected Interface", "the route source with distance 0"],
  1649061769261: ["1", "the distance of a static route"],
  1649061769263: ["EIGRP", "the route source with distance 90"],
  1649090171754: ["DHCP Offer", "the second message, from server to client"],
  1649090171757: ["DHCP Discover", "the first message, from client to server"],
  1649090171759: ["DHCP Request", "the third message, from client to server"],
  1649090171762: ["DHCP Ack", "the fourth message, from server to client"],
  1648893591694: ["Single Homed", "the name for one customer router on one provider router"],
  1648893591696: ["Dual Multihomed", "the name for two customer routers, each linked to both SP1 and SP2"],
  1648926221376: ["IaaS Infrastructure as a Service", "the first model, listed above PaaS and SaaS"],
  1648926221379: ["PaaS Platform as a Service", "the second model, listed between IaaS and SaaS"],
  1648926221381: ["SaaS Software as a Service", "the third model, listed below IaaS and PaaS"],
  1724507440264: ["Generative Adversarial Networks (GANs)", "the model listed between Transformer Models and Variational Auto Encoders"],
};

// The deck swapped this picture for a larger one but kept masks drawn for the old one, so they sit
// below the words they should hide. Redrawn for the new picture, in percent.
const REDRAWN = {
  1647529118915: { x: 60.8, y: 23.5, w: 31.3, h: 8.8 },
  1647529118922: { x: 60.8, y: 48.8, w: 31.3, h: 7.2 },
  1647529118917: { x: 60.8, y: 61.2, w: 31.3, h: 7.2 },
  1647529118919: { x: 60.8, y: 79.4, w: 31.3, h: 7.8 },
};

// Labels a picture prints a second time, outside the deck's own masks: they would give the answer away.
const REPEATED = {
  "tmp44vi024e.png": [
    { x: 3.2, y: 3.3, w: 66.9, h: 12.4 }, // the title
    { x: 51.8, y: 35.6, w: 43.8, h: 8.2 }, // its first line
  ],
};

// ── the package ──────────────────────────────────────────────────────────────
const apkg = readdirSync(DECKS).filter((f) => f.endsWith(".apkg"));
if (apkg.length !== 1) throw new Error(`expected one .apkg in ${DECKS}, found ${apkg.length}`);
const tmp = mkdtempSync(join(tmpdir(), "ccna-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
execFileSync("unzip", ["-q", join(DECKS, apkg[0]), "-d", tmp]);
const member = (name) => zstdDecompressSync(readFileSync(join(tmp, name)));

// The media list is protobuf: entry N (field 1) starts with the file name (its own field 1) of the
// zip member called N.
function mediaNames(buf) {
  const names = [];
  let i = 0;
  const varint = () => {
    let v = 0;
    for (let s = 0; ; s += 7) {
      if (i >= buf.length) throw new Error("the .apkg's media list is cut short");
      const b = buf[i++];
      v |= (b & 127) << s;
      if (b < 128) return v;
    }
  };
  while (i < buf.length) {
    i++; // tag
    const end = varint() + i;
    i++; // tag
    const len = varint();
    names.push(buf.toString("utf8", i, i + len));
    i = end;
  }
  return names;
}
const media = new Map(mediaNames(member("media")).map((name, i) => [name, member(String(i))]));

writeFileSync(join(tmp, "deck.db"), member("collection.anki21b"));
const db = new DatabaseSync(join(tmp, "deck.db"), { readOnly: true });
const names = (table) => new Map(db.prepare(`select id, name from ${table}`).all().map((r) => [r.id, r.name]));
const decks = names("decks");
const types = names("notetypes");
const notes = new Map(db.prepare("select id, mid, flds from notes").all().map((n) => [n.id, n]));

// ── pictures ─────────────────────────────────────────────────────────────────
const pictures = new Map(); // written with the JSON at the very end: a failed run changes nothing

/** Width and height from a PNG's header or a JPEG's start-of-frame marker. */
function sizeOf(buf) {
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 1 < buf.length) {
      while (i < buf.length && buf[i] === 0xff) i++;
      if (i >= buf.length) break;
      const marker = buf[i++];
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) continue;
      if (i + 1 >= buf.length) break;
      const len = buf.readUInt16BE(i);
      if (len < 2 || i + len > buf.length) break;
      if (marker >= 0xc0 && marker <= 0xc3 && i + 6 < buf.length)
        return [buf.readUInt16BE(i + 5), buf.readUInt16BE(i + 3)];
      i += len;
    }
  }
  throw new Error("neither a valid PNG nor JPEG");
}

const pictureSources = new Map();
function picture(name, hides) {
  if (!ALT[name]) throw new Error(`no alt text for ${name}`);
  const data = media.get(name);
  if (!data) throw new Error(`missing media asset ${name}`);
  const file = name.toLowerCase().replace(/[^\w.-]/g, "_");
  const prev = pictureSources.get(file);
  if (prev && prev !== name) throw new Error(`picture filename collision: ${prev} and ${name} -> ${file}`);
  pictureSources.set(file, name);
  pictures.set(file, data);
  const [width, height] = sizeOf(data);
  return { src: `/ccna-cards/${file}`, alt: `${ALT[name]}.${hides ? ` Hidden: ${hides}.` : ""}`, width, height };
}

const imagesIn = (html) => [...html.matchAll(/<img[^>]*src="([^"]+)"/gi)].map((m) => m[1]);
const pct = (v, of) => Math.round((v / of) * 10000) / 100;

/** The masks of an Image Occlusion Enhanced overlay, as percentages of the picture. */
function masksOf(svgName, { width, height }) {
  const svg = media.get(svgName).toString("utf8");
  const num = (el, key) => Number(el.match(new RegExp(`\\s${key}="([-\\d.]+)"`))[1]);
  const root = svg.match(/<svg[^>]*>/)[0];
  const [W, H] = [num(root, "width"), num(root, "height")];
  if (Math.abs(W - width) > 1 || Math.abs(H - height) > 1) throw new Error(`${svgName} was drawn for another picture`);
  return [...svg.matchAll(/<rect\b[^>]*>/g)].map(([el]) => ({
    x: pct(num(el, "x"), W),
    y: pct(num(el, "y"), H),
    w: pct(num(el, "width"), W),
    h: pct(num(el, "height"), H),
    ...(/class="qshape"/.test(el) && { ask: true }),
  }));
}

/** An image-occlusion card: the picture with its label covered in front, uncovered behind. */
function occlusion(id, fields, native) {
  const [answer, hides] = HIDDEN[id] ?? [];
  if (!answer) throw new Error(`no answer for image-occlusion note ${id}`);
  const [image] = imagesIn(fields[native ? 1 : 2]);
  const front = picture(image, hides);
  let masks;
  if (native) {
    const at = (key) => Math.round(Number(fields[0].match(new RegExp(`:${key}=([\\d.]+)`))[1]) * 10000) / 100;
    masks = [{ x: at("left"), y: at("top"), w: at("width"), h: at("height"), ask: true }];
  } else {
    masks = REDRAWN[id] ? [{ ...REDRAWN[id], ask: true }] : masksOf(imagesIn(fields[3])[0], front);
    masks.push(...(REPEATED[image] ?? []));
  }
  // In a "hide all, guess one" card the other labels stay covered on both sides.
  const others = masks.filter((m) => !m.ask);
  const back = { ...picture(image), ...(others.length && { masks: others }) };
  return { front: toText(fields[native ? 2 : 1]), back: answer, images: { front: [{ ...front, masks }], back: [back] } };
}

// ── text ─────────────────────────────────────────────────────────────────────
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " " };

function toText(html) {
  return html
    .replace(/\s+/g, " ") // the source's own line wraps are not line breaks
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<(br|\/?(?:div|ul|ol))\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(\w+);/g, (m, e) => ENTITIES[e] ?? m)
    .replace(/\$/g, "\\$") // a lone $ would open a formula (lib/rich.ts)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l && l !== "• -") // "-" marks an option that is not part of the answer
    .join("\n");
}

// Command lines are set in the code font: whole prompt lines (and the route lines under a `show`)
// as a block, a command that is the answer as inline code. The words are untouched.
const PROMPT = /^(Router\d*|Switch|R\d+)(\([\w-]+\))?#/;
const CLI = new RegExp(`${PROMPT.source}|^[CL] \\d`);
const COMMAND =
  /^(no (cdp|logging|switchport|auto)|show |ip |ipv6 |switchport |spanning-tree |channel-group |copy |hostname$|speed \d|duplex |eigrp |standby \d|default-router |dns-server |network \d|access-list \d|clear |crypto |transport input|service password|banner login|ntp master|terminal monitor|logging synchronous|vtp |boot system|configure terminal|enable( secret .*)?$|exit$|end$|line console 0$|password( flackbox)?$|login$|interface \w+Ethernet )/;

function withCode(text) {
  const out = [];
  let block = [];
  const flush = () => {
    if (block.length) out.push("```\n" + block.join("\n") + "\n```");
    block = [];
  };
  for (const line of text.split("\n")) {
    if (CLI.test(line)) block.push(line);
    else {
      flush();
      out.push(line);
    }
  }
  flush();
  return out.join("\n");
}

const commandsAsCode = (text) =>
  text
    .split("\n")
    .map((line) => line.split(" or ").map((s) => (COMMAND.test(s) || PROMPT.test(s) ? `\`${s}\`` : s)).join(" or "))
    .join("\n");

const CLOZE = /\{\{c(\d+)::([\s\S]*?)\}\}/g;

function cloze(fields, n) {
  let answers = [...fields[0].matchAll(CLOZE)].filter((m) => Number(m[1]) === n).map((m) => toText(m[2]));
  if (new Set(answers).size === 1) answers = answers.slice(0, 1); // one word in several gaps
  return [
    toText(fields[0].replace(CLOZE, (_, k, answer) => (Number(k) === n ? "[…]" : answer))),
    [...answers, toText(fields[1])].filter(Boolean).join("\n"),
  ];
}

// ── cards ────────────────────────────────────────────────────────────────────
function filed(section, id) {
  if (!SECTIONS[section]) throw new Error(`no exam domain for section ${section}`);
  const [domain, title] = SECTIONS[section];
  const course = DOMAINS[(movedTo.get(id) ?? domain) - 1];
  const unit = `${section}_${title.replace(/ /g, "_")}`;
  return { course, unit, topic: "", tag: `${course}::${unit}`, deck: `Section ${section}` };
}

const anki = db
  .prepare("select nid, did, ord from cards order by nid, ord")
  .all()
  .map(({ nid, did, ord }) => {
    const note = notes.get(nid);
    const fields = note.flds.split("\x1f");
    const type = types.get(note.mid);
    let card;
    if (type.startsWith("Image Occlusion")) card = occlusion(nid, fields, type === "Image Occlusion");
    else {
      const [front, back] = type.startsWith("Cloze") ? cloze(fields, ord + 1) : fields.map(toText);
      const [f, b] = [imagesIn(fields[0]), imagesIn(fields[1])].map((l) => l.map((name) => picture(name)));
      card = { front: withCode(front), back: commandsAsCode(back) };
      if (f.length || b.length) card.images = { ...(f.length && { front: f }), ...(b.length && { back: b }) };
    }

    return { id: `${nid}-${ord}`, ...filed(Number(decks.get(did).match(/Section (\d+)$/)?.[1]), nid), ...card };
  });

// Hashed from the front alone, so moving one to another section keeps its schedule.
const added = JSON.parse(readFileSync(join(SOURCE, "v2-cards.json"), "utf8")).map(({ section, front, back }) => {
  const base = filed(section);
  return {
    id: contentId("CCNA", "v2", front),
    ...base,
    topic: "added for v2.0",
    tag: `${base.course}::${base.unit}::added for v2.0`,
    front,
    back,
  };
});

// Stable: Anki's order within a section, then the added cards.
const cards = [...anki, ...added].sort((a, b) => parseInt(a.unit, 10) - parseInt(b.unit, 10));
const seenIds = new Set();
for (const c of cards) {
  if (seenIds.has(c.id)) throw new Error(`duplicate CCNA card id ${c.id}: ${c.front.slice(0, 60)}`);
  seenIds.add(c.id);
}

rmSync(PICTURES, { recursive: true, force: true });
mkdirSync(PICTURES, { recursive: true });
for (const [file, data] of pictures) writeFileSync(join(PICTURES, file), data);
writeFileSync(OUT, JSON.stringify(cards, null, 2) + "\n");
console.log(`Wrote ${cards.length} cards to data/ccna-cards.json, ${pictures.size} pictures to public/ccna-cards/`);
for (const course of DOMAINS) {
  const inDomain = cards.filter((c) => c.course === course);
  console.log(`  ${course.padEnd(46)} ${String(inDomain.length).padStart(3)} cards, sections ${[...new Set(inDomain.map((c) => parseInt(c.unit, 10)))].join(", ")}`);
}
