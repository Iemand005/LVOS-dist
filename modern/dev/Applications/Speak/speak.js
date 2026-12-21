const message = document.getElementById("message");
const speakButton = document.getElementById("speak");
const volume = document.getElementById("volume");
const speed = document.getElementById("speed");
const pitch = document.getElementById("pitch");
const volumeOut = document.getElementById("volume-out");
const speedOut = document.getElementById("speed-out");
const pitchOut = document.getElementById("pitch-out");

speakButton.addEventListener("click", () => {
	speech.say(message.value);
}, false);

volume.addEventListener("input", () => {
	speech.volume = Number(volume.value);
	volumeOut.value = volume.value;
}, false);

speed.addEventListener("input", () => {
	speech.speed = Number(speed.value);
	speedOut.value = speed.value;
}, false);

pitch.addEventListener("input", () => {
	speech.pitch = Number(pitch.value);
	pitchOut.value = pitch.value;
}, false);

volumeOut.value = volume.value;
speedOut.value = speed.value;
pitchOut.value = pitch.value;

LVMessenger.registerThemeChangeHandler();