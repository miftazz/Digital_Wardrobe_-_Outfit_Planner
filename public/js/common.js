// Shared helpers: fetch JSON, show messages, and render outfit previews.
const $ = selector => document.querySelector(selector);
async function api(url, method = 'GET', data) {
    const options = { method };
    if (data instanceof FormData)
        options.body = data;
    else if (data !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(data);
    }
    const response = await fetch('/api' + url, options);
    const result = await response.json().catch(() => ({ error: 'Request failed (' + response.status + ').' }));
    if (!response.ok) {
        if (response.status === 401 && !location.pathname.match(/login|register/))
            location.href = '/login.html';
        throw Error(result.error || 'Request failed.');
    }
    return result;
}
function message(text, error = false) {
    $('#message').textContent = text;
    $('#message').classList.toggle('error', error);
}
function safe(fn) {
    return async (event) => {
        try {
            await fn(event);
        }
        catch (error) {
            message(error.message, true);
        }
    };
}
function formData(form) {
    return Object.fromEntries(new FormData(form));
}
function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined)
        el.textContent = text;
    if (cls)
        el.className = cls;
    return el;
}
function imageURL(id) {
    return '/api/items/' + id + '/image';
}
function preview(container, pieces, publicId) {
    container.replaceChildren();
    for (const p of pieces) {
        const img = element('img', undefined, 'piece');
        img.alt = 'Clothing item';
        img.src = publicId ? '/api/outfits/explore/' + publicId + '/image/' + p.itemId : imageURL(p.itemId);
        Object.assign(img.style, {
            left: p.x + '%',
            top: p.y + '%',
            width: p.width + '%',
            height: p.height + '%',
            transform: 'rotate(' + p.rotation + 'deg)'
        });
        container.append(img);
    }
}
function outfitData(form, pieces) {
    const data = formData(form);
    return {
        name: data.name,
        description: data.description,
        isPublic: data.privacy === 'public',
        canvasData: pieces
    };
}
function outfitCard(outfit, explore = false) {
    const card = element('article', undefined, 'item-card outfit-card');
    const canvas = element('div', undefined, 'canvas');
    preview(canvas, outfit.canvasData, explore ? outfit._id : null);
    card.append(canvas, element('h3', outfit.name), element('p', explore ? 'By ' + outfit.creator : outfit.isPublic ? 'Public' : 'Private', 'privacy'));
    const time = element('time', new Date(outfit.createdAt).toLocaleDateString());
    time.dateTime = outfit.createdAt;
    card.append(time);
    return card;
}
if ($('#logout'))
    $('#logout').onclick = safe(async () => {
        await api('/auth/logout', 'POST');
        location.href = '/';
    });
document.querySelectorAll('nav a').forEach(a => {
    if (a.pathname === location.pathname)
        a.setAttribute('aria-current', 'page');
});
