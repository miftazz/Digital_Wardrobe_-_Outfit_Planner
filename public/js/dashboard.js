safe(async () => {
    const [user, items, outfits] = await Promise.all([api('/auth/me'), api('/items'), api('/outfits')]);
    $('#name').textContent = user.name;
    $('#item-count').textContent = items.length;
    $('#outfit-count').textContent = outfits.length;
    for (const item of items.slice(0, 4)) {
        const card = element('article', undefined, 'item-card');
        const img = element('img');
        img.src = imageURL(item._id);
        img.alt = item.name;
        card.append(img, element('h3', item.name));
        $('#recent-items').append(card);
    }
    for (const outfit of outfits.slice(0, 4))
        $('#recent-outfits').append(outfitCard(outfit));
    if (!items.length)
        $('#recent-items').textContent = 'Your wardrobe is empty. Add your first item!';
    if (!outfits.length)
        $('#recent-outfits').textContent = 'No saved outfits yet.';
})();
