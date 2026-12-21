
// navigator.getUserMedia =
//   navigator.getUserMedia ||
//   navigator.webkitGetUserMedia ||
//   navigator.mozGetUserMedia;

// if (navigator.getUserMedia) {
//   navigator.getUserMedia(
//     { audio: true, video: { width: 1280, height: 720 } },
//     (stream) => {
//       const video = document.querySelector("video");
//       video.srcObject = stream;
//       video.onloadedmetadata = (e) => {
//         video.play();
//       };
//     },
//     (err) => {
//       console.error(`The following error occurred: ${err.name}`);
//     },
//   );
// } else {
//   console.log("getUserMedia not supported");
// }

class Media {
    /**
     * @param {(stream:MediaStream)=>void} callback
     * @param {(exception:any)=>void} [onError]
     */
    getMicrophoneStream(callback, onError, deviceId) {
        if (typeof onError !== "function") onError = ex => {
            console.error("Failed to get microphone stream", ex);
        }
        let audioConstraints = true;
        if (deviceId) audioConstraints = { deviceId: { exact: deviceId } };
        try {
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
                navigator.mediaDevices.getUserMedia({ audio: audioConstraints }).then(callback).catch(onError);
            else if (navigator.getUserMedia) navigator.getUserMedia({audio: audioConstraints, video: false}, callback, onError);
        } catch (error) {
            console.error("Microphone access denied or failed:", error);
        }
    }

    enumerateAudioInputs(callback) {
        if (typeof callback !== "function") return;
        if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== "function") {
            callback([]);
            return;
        }
        navigator.mediaDevices.enumerateDevices().then(devices => {
            const inputs = [];
            for (let i = 0; i < devices.length; i++) {
                if (devices[i].kind === "audioinput") inputs.push(devices[i]);
            }
            callback(inputs);
        }).catch(() => { callback([]); });
    }

    getDisplayStream() {
        try {
            return navigator.mediaDevices.getDisplayMedia({
                video: true,
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false
                }
            });
        } catch (error) {
            console.error("Display capture access denied or failed:", error);
        }
    }
}