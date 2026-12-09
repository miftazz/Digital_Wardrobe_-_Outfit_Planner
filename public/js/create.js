let pieces = [],
  selected = -1,
  outfitId = null;
const canvas = $("#canvas");
canvas.classList.add("editable");
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function select(index) {
  selected = index;
  canvas
    .querySelectorAll(".piece")
    .forEach((img, i) => img.classList.toggle("selected", i === index));
  const p = pieces[index];
  if (p) {
    $("#size").value = p.width;
    $("#rotation").value = p.rotation;
  }
  for (const id of [
    "size",
    "rotation",
    "forward",
    "backward",
    "remove",
    "remove-background",
  ])
    $("#" + id).disabled = !p;
}

function render() {
  preview(canvas, pieces);
  canvas.querySelectorAll(".piece").forEach((img, i) => {
    img.draggable = false;
    img.onpointerdown = (e) => {
      e.preventDefault();
      select(i);
      img.setPointerCapture(e.pointerId);
      const rect = canvas.getBoundingClientRect(),
        p = pieces[i],
        startX = e.clientX,
        startY = e.clientY,
        x = p.x,
        y = p.y;
      img.onpointermove = (ev) => {
        p.x = clamp(
          x + ((ev.clientX - startX) / rect.width) * 100,
          0,
          100 - p.width,
        );
        p.y = clamp(
          y + ((ev.clientY - startY) / rect.height) * 100,
          0,
          100 - p.height,
        );
        img.style.left = p.x + "%";
        img.style.top = p.y + "%";
      };
      img.onpointerup =
        img.onpointercancel =
        img.onlostpointercapture =
          () => {
            img.onpointermove = null;
          };
    };
  });
  select(selected);
}

function positionFor(item) {
  const same = pieces.filter((p) => p.category === item.category).length;
  const positions = {
    Tops: { x: 34, y: 5, width: 32 },
    Bottoms: { x: 34, y: 36, width: 32 },
    Dresses: { x: 34, y: 8, width: 32 },
    Shoes: { x: 35, y: 70, width: 30 },
    Accessories: { x: 4, y: 35, width: 23 },
    Bags: { x: 73, y: 35, width: 23 },
  };

  const place = positions[item.category] || { x: 34, y: 35, width: 32 };

  return {
    x: clamp(place.x + (same % 3) * 3, 0, 100 - place.width),
    y: clamp(place.y + (same % 3) * 3, 0, 100 - place.width),
    width: place.width,
  };
}

function add(item) {
  if (pieces.length >= 40) return message("Maximum 40 pieces.", true);
  const place = positionFor(item);
  pieces.push({
    itemId: item._id,
    category: item.category,
    x: place.x,
    y: place.y,
    width: place.width,
    height: place.width,
    rotation: 0,
    removeBackground: false,
  });
  selected = pieces.length - 1;
  render();
}

$("#size").oninput = (e) => {
  const p = pieces[selected];
  if (!p) return;
  p.width = p.height = Number(e.target.value);
  p.x = Math.min(p.x, 100 - p.width);
  p.y = Math.min(p.y, 100 - p.height);
  render();
};

$("#rotation").oninput = (e) => {
  if (pieces[selected]) {
    pieces[selected].rotation = Number(e.target.value);
    render();
  }
};

function move(step) {
  const to = selected + step;
  if (selected < 0 || to < 0 || to >= pieces.length) return;
  [pieces[selected], pieces[to]] = [pieces[to], pieces[selected]];
  selected = to;
  render();
}

$("#forward").onclick = () => move(1);
$("#backward").onclick = () => move(-1);

$("#remove").onclick = () => {
  if (selected >= 0) {
    pieces.splice(selected, 1);
    selected = -1;
    render();
  }
};

$("#clear").onclick = () => {
  if (pieces.length && confirm("Clear this canvas?")) {
    pieces = [];
    selected = -1;
    render();
  }
};

async function removeImageBackground() {
  const piece = pieces[selected];
  if (!piece) return;
  const response = await fetch(imageURL(piece.itemId));
  if (!response.ok) throw Error("Could not load this clothing image.");
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const work = document.createElement("canvas");
  work.width = Math.round(bitmap.width * scale);
  work.height = Math.round(bitmap.height * scale);
  const context = work.getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, work.width, work.height);
  const image = context.getImageData(0, 0, work.width, work.height);
  const data = image.data,
    width = work.width,
    height = work.height;
  const visited = new Uint8Array(width * height);
  const queue = new Uint32Array(width * height);
  let start = 0,
    end = 0;

  function isBackground(index) {
    const i = index * 4,
      r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    return (
      r > 215 &&
      g > 215 &&
      b > 215 &&
      Math.max(r, g, b) - Math.min(r, g, b) < 45
    );
  }

  function addEdge(index) {
    if (!visited[index] && isBackground(index)) {
      visited[index] = 1;
      queue[end++] = index;
    }
  }

  for (let x = 0; x < width; x++) {
    addEdge(x);
    addEdge((height - 1) * width + x);
  }

  for (let y = 0; y < height; y++) {
    addEdge(y * width);
    addEdge(y * width + width - 1);
  }

  while (start < end) {
    const index = queue[start++],
      x = index % width,
      y = Math.floor(index / width);
    data[index * 4 + 3] = 0;
    if (x > 0) addEdge(index - 1);
    if (x < width - 1) addEdge(index + 1);
    if (y > 0) addEdge(index - width);
    if (y < height - 1) addEdge(index + width);
  }

  context.putImageData(image, 0, 0);
  const blob = await new Promise((resolve) =>
    work.toBlob(resolve, "image/png"),
  );
  if (!blob) throw Error("Could not process this image.");
  if (blob.size > 3 * 1024 * 1024)
    throw Error(
      "The processed image is too large. Try a smaller clothing photo.",
    );

  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  await api("/items/" + piece.itemId + "/cutout", "PUT", { image: base64 });
  piece.removeBackground = true;
  render();
  message("Background removed for this canvas item.");
}

$("#remove-background").onclick = safe(removeImageBackground);

$("#outfit-form").onsubmit = safe(async (e) => {
  e.preventDefault();
  if (!pieces.length) throw Error("Add at least one clothing item.");
  const saved = await api(
    "/outfits" + (outfitId ? "/" + outfitId : ""),
    outfitId ? "PUT" : "POST",
    outfitData(e.target, pieces),
  );
  outfitId = saved._id;
  history.replaceState(null, "", "/create.html?id=" + outfitId);
  message("Outfit saved. Find it in My Outfits.");
});

select(-1);

safe(async () => {
  const items = await api("/items");
  for (const item of items) {
    const button = element("button");
    const img = element("img");
    img.src = imageURL(item._id);
    img.alt = item.name;
    button.append(img, document.createTextNode(item.name));
    button.onclick = () => add(item);
    $("#palette").append(button);
  }

  if (!items.length)
    $("#palette").textContent = "Upload clothes in My Wardrobe first.";

  const id = new URLSearchParams(location.search).get("id");
  if (id) {
    const outfit = await api("/outfits/" + id);
    outfitId = id;
    pieces = outfit.canvasData;
    const f = $("#outfit-form");
    f.elements.name.value = outfit.name;
    f.elements.description.value = outfit.description;
    f.elements.privacy.value = outfit.isPublic ? "public" : "private";
  } else if (new URLSearchParams(location.search).has("shuffle")) {
    const draft = JSON.parse(sessionStorage.getItem("shuffleDraft") || "[]");
    pieces = draft.filter((p) => items.some((i) => i._id === p.itemId));
    sessionStorage.removeItem("shuffleDraft");
  }

  render();
})();
