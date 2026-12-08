let items = [], pieces = [];

// Pick a random clothing item from a category.
const pick = array => array[Math.floor(Math.random() * array.length)];
const category = name => items.filter(i => i.category === name);

// Choose a valid outfit type, then build a collage.
function generate() {
    const types = [];
    if (category('Tops').length && category('Bottoms').length)
        types.push('regular');
    if (category('Dresses').length)
        types.push('dress');
    if (!types.length) {
        pieces = [];
        preview($('#preview'), pieces);
        $('#shuffle-note').textContent = 'Add a dress or both a top and a bottom to your wardrobe.';
        $('#save').disabled = $('#customize').disabled = true;
        return;
    }
    const type = pick(types), chosen = type === 'regular' ? [pick(category('Tops')), pick(category('Bottoms'))] : [pick(category('Dresses'))];

    // Add shoes and optional accessories when available.
    const shoes = pick(category('Shoes'));
    if (shoes)
        chosen.push(shoes);
    for (const name of ['Bags', 'Accessories', 'Outerwear']) {
        const item = pick(category(name));
        if (item && Math.random() < .65)
            chosen.push(item);
    }

    // Store each image position for the outfit builder.
    pieces = chosen.map((item, i) => ({
        itemId: item._id,
        x: 5 + (i % 2) * 48,
        y: 4 + Math.floor(i / 2) * 32,
        width: 43,
        height: 29,
        rotation: 0
    }));
    preview($('#preview'), pieces);
    $('#shuffle-note').textContent = chosen.map(i => i.name).join(' · ') + (shoes ? '' : ' — Add shoes for a complete look.');
    $('#shuffle').textContent = 'Shuffle again ↻';
    $('#save').disabled = $('#customize').disabled = false;
}

// Load the current user's wardrobe before enabling Shuffle.
$('#shuffle').disabled = true;
safe(async () => {
    items = await api('/items');
    $('#shuffle').disabled = false;
})();
$('#shuffle').onclick = generate;

// Transfer the generated outfit to Make a Fit!
$('#customize').onclick = () => {
    sessionStorage.setItem('shuffleDraft', JSON.stringify(pieces));
    location.href = '/create.html?shuffle=1';
};

// Save the generated outfit to MongoDB through the API.
$('#outfit-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    if (!pieces.length)
        throw Error('Generate an outfit first.');
    await api('/outfits', 'POST', outfitData(e.target, pieces));
    e.target.reset();
    message('Outfit saved to My Outfits.');
});
