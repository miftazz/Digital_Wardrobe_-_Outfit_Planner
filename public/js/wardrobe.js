let items = [], editing = null;
const form = $('#item-form');
function render() {
    const search = $('#search').value.toLowerCase(), category = $('#category').value, color = $('#color').value;
    const list = $('#items');
    list.replaceChildren();
    for (const item of items.filter(i => i.name.toLowerCase().includes(search) && (!category || i.category === category) && (!color || i.color.toLowerCase() === color))) {
        const card = $('#item-template').content.cloneNode(true);
        card.querySelector('img').src = imageURL(item._id);
        card.querySelector('img').alt = item.name;
        card.querySelector('h3').textContent = item.name;
        card.querySelector('.meta').textContent = item.category + ' · ' + item.color;
        card.querySelector('.description').textContent = item.description;
        card.querySelector('.edit').onclick = () => edit(item);
        card.querySelector('.delete').onclick = safe(async () => {
            if (confirm('Delete this clothing item?')) {
                await api('/items/' + item._id, 'DELETE');
                if (editing === item._id)
                    reset();
                await load();
                message('Item deleted.');
            }
        });
        list.append(card);
    }
    if (!list.children.length)
        list.textContent = 'No matching clothing items.';
}
async function load() {
    items = await api('/items');
    const select = $('#color'), old = select.value;
    select.replaceChildren(new Option('All colors', ''));
    for (const color of [...new Set(items.map(i => i.color.toLowerCase()))].sort())
        select.add(new Option(color, color));
    select.value = old;
    render();
}
function edit(item) {
    editing = item._id;
    for (const k of ['name', 'category', 'color', 'description'])
        form.elements[k].value = item[k];
    form.elements.image.required = false;
    $('#image-label').hidden = true;
    $('#cancel-edit').hidden = false;
    $('#form-title').textContent = 'Edit clothing item';
    form.scrollIntoView({ behavior: 'smooth' });
}
function reset() {
    editing = null;
    form.reset();
    form.elements.image.required = true;
    $('#image-label').hidden = false;
    $('#cancel-edit').hidden = true;
    $('#form-title').textContent = 'Add a clothing item';
}
// Compress large phone photos while preserving transparency (PNG/WebP).
async function shrink(file) {
    if (!file)
        return file;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('Choose a JPEG, PNG or WebP image.');
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', .85));
    if (!blob)
        throw Error('Could not read image.');
    return blob;
}
form.onsubmit = safe(async (e) => {
    e.preventDefault();
    if (editing) {
        const data = formData(form);
        delete data.image;
        await api('/items/' + editing, 'PUT', data);
    }
    else {
        const data = new FormData(form);
        const blob = await shrink(form.elements.image.files[0]);
        data.set('image', blob, 'clothing.' + (blob.type === 'image/jpeg' ? 'jpg' : blob.type === 'image/png' ? 'png' : 'webp'));
        await api('/items', 'POST', data);
    }
    reset();
    await load();
    message('Clothing item saved.');
});
$('#cancel-edit').onclick = reset;
for (const id of ['search', 'category', 'color'])
    $('#' + id).oninput = render;
safe(load)();
