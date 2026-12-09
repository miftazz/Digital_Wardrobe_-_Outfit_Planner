let items = [], editing = null;
const form = $('#item-form');

function render() {
    const search = $('#search').value.toLowerCase();
    const category = $('#category').value;
    const color = $('#color').value;
    const list = $('#items');

    list.replaceChildren();

    for (const item of items.filter(i =>
        i.name.toLowerCase().includes(search) &&
        (!category || i.category === category) &&
        (!color || i.color.toLowerCase() === color)
    )) {
        const card = $('#item-template').content.cloneNode(true);

        card.querySelector('img').src = imageURL(item._id);
        card.querySelector('img').alt = item.name;
        card.querySelector('h3').textContent = item.name;
        card.querySelector('.meta').textContent =
            item.category + ' · ' + item.color;
        card.querySelector('.description').textContent =
            item.description;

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

        // Add background removal button
        const actions = card.querySelector('.actions');
        const removeButton = document.createElement('button');

        removeButton.type = 'button';
        removeButton.className = 'outline';
        removeButton.textContent = 'Remove Background';

        removeButton.onclick = safe(async () => {
            removeButton.disabled = true;
            removeButton.textContent = 'Processing...';

            try {
                await removeImageBackground(item);
                message('Background removed successfully.');
                await load();
            } finally {
                removeButton.disabled = false;
                removeButton.textContent = 'Remove Background';
            }
        });

        actions.append(removeButton);
        list.append(card);
    }

    if (!list.children.length)
        list.textContent = 'No matching clothing items.';
}

async function load() {
    items = await api('/items');

    const select = $('#color');
    const old = select.value;

    select.replaceChildren(new Option('All colors', ''));

    for (const color of [
        ...new Set(items.map(i => i.color.toLowerCase()))
    ].sort()) {
        select.add(new Option(color, color));
    }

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

// Compress large phone photos while preserving transparency.
async function shrink(file) {
    if (!file)
        return file;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('Choose a JPEG, PNG or WebP image.');

    const bitmap = await createImageBitmap(file);

    const scale = Math.min(
        1,
        1000 / Math.max(bitmap.width, bitmap.height)
    );

    const canvas = document.createElement('canvas');

    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    canvas.getContext('2d').drawImage(
        bitmap, 0, 0, canvas.width, canvas.height
    );

    bitmap.close();

    const blob = await new Promise(resolve =>
        canvas.toBlob(
            resolve,
            file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp',
            .85
        )
    );

    if (!blob)
        throw Error('Could not read image.');

    return blob;
}

// Remove light background pixels from a clothing image.
async function removeImageBackground(item) {
    const response = await fetch(imageURL(item._id));

    if (!response.ok)
        throw Error('Could not load this clothing image.');

    const bitmap = await createImageBitmap(await response.blob());

    const scale = Math.min(
        1,
        900 / Math.max(bitmap.width, bitmap.height)
    );

    const work = document.createElement('canvas');

    work.width = Math.max(1, Math.round(bitmap.width * scale));
    work.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = work.getContext('2d', {
        willReadFrequently: true
    });

    context.drawImage(
        bitmap, 0, 0, work.width, work.height
    );

    bitmap.close();

    const image = context.getImageData(
        0, 0, work.width, work.height
    );

    const data = image.data;
    const width = work.width;
    const height = work.height;

    const visited = new Uint8Array(width * height);
    const queue = new Uint32Array(width * height);

    let start = 0;
    let end = 0;

    function isBackground(index) {
        const i = index * 4;

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        return r > 215 &&
            g > 215 &&
            b > 215 &&
            Math.max(r, g, b) - Math.min(r, g, b) < 45;
    }

    function addEdge(index) {
        if (!visited[index] && isBackground(index)) {
            visited[index] = 1;
            queue[end++] = index;
        }
    }

    // Start from all four image edges.
    for (let x = 0; x < width; x++) {
        addEdge(x);
        addEdge((height - 1) * width + x);
    }

    for (let y = 0; y < height; y++) {
        addEdge(y * width);
        addEdge(y * width + width - 1);
    }

    // Flood-fill connected light background pixels.
    while (start < end) {
        const index = queue[start++];

        const x = index % width;
        const y = Math.floor(index / width);

        data[index * 4 + 3] = 0;

        if (x > 0)
            addEdge(index - 1);

        if (x < width - 1)
            addEdge(index + 1);

        if (y > 0)
            addEdge(index - width);

        if (y < height - 1)
            addEdge(index + width);
    }

    context.putImageData(image, 0, 0);

    const blob = await new Promise(resolve =>
        work.toBlob(resolve, 'image/png')
    );

    if (!blob)
        throw Error('Could not process this image.');

    if (blob.size > 3 * 1024 * 1024)
        throw Error('Processed image is too large. Try a smaller photo.');

    const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;

        reader.readAsDataURL(blob);
    });

    await api(
        '/items/' + item._id + '/cutout',
        'PUT',
        { image: base64 }
    );
}

// Save clothing items.
form.onsubmit = safe(async (e) => {
    e.preventDefault();

    if (editing) {
        const data = formData(form);
        delete data.image;

        await api('/items/' + editing, 'PUT', data);
    } else {
        const data = new FormData(form);

        const blob = await shrink(
            form.elements.image.files[0]
        );

        data.set(
            'image',
            blob,
            'clothing.' +
            (blob.type === 'image/jpeg' ? 'jpg' :
                blob.type === 'image/png' ? 'png' : 'webp')
        );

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