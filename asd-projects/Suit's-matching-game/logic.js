
var allImages = [];
var shuffledImages = [];
var matchedPairs = 0;
var moves = 0;
var elapsedSeconds = 0;
var gameTimer;
var waitingForMatch = false;
var cardGuess = [];

function start() {
    clearInterval(gameTimer);
    matchedPairs = 0;
    moves = 0;
    elapsedSeconds = 0;
    waitingForMatch = false;
    cardGuess = [];
    $('#match-grid').html('');
    allImages = [];
    shuffledImages = [];
    $('#move-count').text(moves);
    $('#pair-count').text('0 / 9');
    $('#game-time').text('00:00');
    $('#game-status').text('Pick a card to start the clock.').removeClass('is-complete');

    for (var i = 0; i < 9; i++) {
        randomizeImages();
    }
    shuffledImages = shuffleArray(allImages);

    for (var i = 0; i < 18; i++) {
        var cardDiv = "<button class='card-container' type='button' id='card-" + i +
            "' data-match='" + shuffledImages[i].matchId +
            "' aria-label='Hidden card'><span class='card card_front' aria-hidden='true'></span>" +
            "<span class='card card_back' aria-hidden='true'><img draggable='false' alt='' src='" +
            shuffledImages[i].src + "'></span></button>";
        $('#match-grid').append(cardDiv);
    }
    addFlip();
}

function randomizeImages() {
    var randomNum = Math.floor(Math.random() * images.length);
    var matchId = 'pair-' + randomNum;
    allImages.push({ src: images[randomNum], matchId: matchId });
    allImages.push({ src: images[randomNum], matchId: matchId });
    return allImages;
}

function addFlip() {
    $('.card-container').on('click', function() {
        if (waitingForMatch || $(this).hasClass('is-flipped') || $(this).hasClass('matched')) return;

        if (moves === 0 && cardGuess.length === 0) {
            gameTimer = setInterval(updateTimer, 1000);
        }

        $(this).addClass('is-flipped');
        $(this).attr('aria-label', 'Revealed card');
        cardGuess.push(this);

        if (cardGuess.length === 2) {
            moves++;
            $('#move-count').text(moves);
            var card1 = cardGuess[0];
            var card2 = cardGuess[1];
            cardGuess = [];
            waitingForMatch = true;
            setTimeout(function() {
                checkAnswers(card1, card2);
                waitingForMatch = false;
            }, 700);
        }
    });
}

function checkAnswers(card1, card2) {
    if (card1.dataset.match === card2.dataset.match) {
        card1.classList.add('matched');
        card2.classList.add('matched');
        card1.disabled = true;
        card2.disabled = true;
        card1.setAttribute('aria-label', 'Matched pair');
        card2.setAttribute('aria-label', 'Matched pair');
        matchedPairs++;
        $('#pair-count').text(matchedPairs + ' / 9');
        $('#game-status').text('Pair found. Nice work.');
    } else {
        card1.classList.remove('is-flipped');
        card2.classList.remove('is-flipped');
        card1.setAttribute('aria-label', 'Hidden card');
        card2.setAttribute('aria-label', 'Hidden card');
        $('#game-status').text('No match. Give it another go.');
    }

    if (matchedPairs === 9) {
        clearInterval(gameTimer);
        $('#game-status').text('All pairs found. Case closed!').addClass('is-complete');
    }
}

function updateTimer() {
    elapsedSeconds++;
    var minutes = Math.floor(elapsedSeconds / 60);
    var seconds = elapsedSeconds % 60;
    $('#game-time').text(
        String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0')
    );
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}
