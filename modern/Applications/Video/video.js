// Video player (for video files and YouTube) Not yet finished.
// Lasse Lauwerys � 2024

const youtubeFrame = document.getElementById("youtube");

document.onload = ev => {
    console.log("I DID A THINGK", ev);
    const location = new URL(window.location);
    const type = location.searchParams.get("type");
    switch (type) {
        case "youtube":
            /*const*/const youtube = new YouTubeParser(location.searchParams.get("url"));
            youtubeFrame.url = youtube.embedURL.href;
            break;
    }
};