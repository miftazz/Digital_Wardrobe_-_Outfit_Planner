// The array is the canvas: its order determines which image is on top.
let pieces = [], selected = -1, outfitId = null;
const canvas = $('#canvas');
canvas.classList.add('editable');
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function select(index) {
    selected = index;
    canvas.querySelectorAll('.piece').forEach((img, i) => img.classList.toggle('selected', i === index));
    const p = pieces[index];
    if (p) {
        $('#size').value = p.width;
        $('#rotation').value = p.rotation;
    }
    for (const id of ['size', 'rotation', 'forward', 'backward', 'remove'])
        $('#' + id).disabled = !p;
}
function render() {
    preview(canvas, pieces);
    canvas.querySelectorAll('.piece').forEach((img, i) => {
        img.draggable = false;
        img.onpointerdown = e => {
            e.preventDefault();
            select(i);
            img.setPointerCapture(e.pointerId);
            const rect = canvas.getBoundingClientRect(), p = pieces[i], startX = e.clientX, startY = e.clientY, x = p.x, y = p.y;
            img.onpointermove = ev => {
                p.x = clamp(x + (ev.clientX - startX) / rect.width * 100, 0, 100 - p.width);
                p.y = clamp(y + (ev.clientY - startY) / rect.height * 100, 0, 100 - p.height);
                img.style.left = p.x + '%';
                img.style.top = p.y + '%';
            };
            img.onpointerup = img.onpointercancel = img.onlostpointercapture = () => {
                img.onpointermove = null;
            };
        };
    });
    select(selected);
}
function add(item) {
    if (pieces.length >= 40)
        return message('Maximum 40 pieces.', true);
    pieces.push({
        itemId: item._id,
        x: 10 + (pieces.length % 5) * 8,
        y: 10 + (pieces.length % 5) * 8,
        width: 35,
        height: 35,
        rotation: 0
    });
    selected = pieces.length - 1;
    render();
}
$('#size').oninput = e => {
    const p = pieces[selected];
    if (!p)
        return;
    p.width = p.height = Number(e.target.value);
    p.x = Math.min(p.x, 100 - p.width);
    p.y = Math.min(p.y, 100 - p.height);
    render();
};
$('#rotation').oninput = e => {
    if (pieces[selected]) {
        pieces[selected].rotation = Number(e.target.value);
        render();
    }
};
function move(step) {
    const to = selected + step;
    if (selected < 0 || to < 0 || to >= pieces.length)
        return;
    [pieces[selected], pieces[to]] = [pieces[to], pieces[selected]];
    selected = to;
    render();
}
$('#forward').onclick = () => move(1);
$('#backward').onclick = () => move(-1);
$('#remove').onclick = () => {
    if (selected >= 0) {
        pieces.splice(selected, 1);
        selected = -1;
        render();
    }
};
$('#clear').onclick = () => {
    if (pieces.length && confirm('Clear this canvas?')) {
        pieces = [];
        selected = -1;
        render();
    }
};
$('#outfit-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    if (!pieces.length)
        throw Error('Add at least one clothing item.');
    const saved = await api('/outfits' + (outfitId ? '/' + outfitId : ''), outfitId ? 'PUT' : 'POST', outfitData(e.target, pieces));
    outfitId = saved._id;
    history.replaceState(null, '', '/create.html?id=' + outfitId);
    message('Outfit saved. Find it in My Outfits.');
});
select(-1);
safe(async () => {
    const items = await api('/items');
    for (const item of items) {
        const button = element('button');
        const img = element('img');
        img.src = imageURL(item._id);
        img.alt = item.name;
        button.append(img, document.createTextNode(item.name));
        button.onclick = () => add(item);
        $('#palette').append(button);
    }
    if (!items.length)
        $('#palette').textContent = 'Upload clothes in My Wardrobe first.';
    const id = new URLSearchParams(location.search).get('id');
    if (id) {
        const outfit = await api('/outfits/' + id);
        outfitId = id;
        pieces = outfit.canvasData;
        const f = $('#outfit-form');
        f.elements.name.value = outfit.name;
        f.elements.description.value = outfit.description;
        f.elements.privacy.value = outfit.isPublic ? 'public' : 'private';
    }
    else if (new URLSearchParams(location.search).has('shuffle')) {
        const draft = JSON.parse(sessionStorage.getItem('shuffleDraft') || '[]');
        pieces = draft.filter(p => items.some(i => i._id === p.itemId));
        sessionStorage.removeItem('shuffleDraft');
    }
    render();
})();
