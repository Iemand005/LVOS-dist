class Speech {
    constructor() {
        this.volume = 1;
        this.speed = 1;
        this.pitch = 1;
    }

    say(msg) {
        const utterance = new SpeechSynthesisUtterance(msg);
        utterance.rate = this.speed;
        utterance.volume = this.volume;
        utterance.pitch = this.pitch;
        speechSynthesis.speak(utterance);
    }
}

const speech = new Speech;