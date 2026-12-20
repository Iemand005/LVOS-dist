//  Cover flow
// Lasse Lauwerys � 2024

/*const*/const oneDiv = document.querySelector("div");
/*const*/const allDivs = document.querySelectorAll("div");

function fixZIndex(){
    /*const*/const rightHandDivs = document.querySelectorAll("div#active~div");
    allDivs.forEach((elmeent, index) => {
        elmeent.style.zIndex = 0;
    });
    rightHandDivs.forEach((elmeent, index) => {
        elmeent.style.zIndex = -1-index;
    });
}

fixZIndex();

/*let*/let neededWidth = 0;
allDivs.forEach(element => {
    fixZIndex();
    neededWidth += element.offsetWidth;
    element.addEventListener("click", event => {
        
        activateElement(event.target);
        flow.scroll(event.target.offsetLeft + event.target.offsetWidth/2 - window.innerWidth/2, 0)
    });
});

/*const*/const section = document.querySelector("section");

if (section) {
    document.querySelector("section").style.width = neededWidth;
    flow.getElementsByTagName("section")[0].style.width = `${neededWidth}px`;
}

function activateElement(element){

    document.getElementById("active").removeAttribute("id");
    element.id = "active";
    fixZIndex();

}

function scroll(ev){
    /*const*/const eyea = document.elementFromPoint(window.innerWidth/2, window.innerHeight/2);
    console.log("ratte")
    if(eyea.tagName == "DIV") activateElement(eyea);
}

/*const*/var flow = document.getElementsByClassName("coverflow")[0];
document.querySelector(".coverflow").onscroll = scroll
flow.onscroll = scroll;
window.onscroll = scroll;
window.onscroll = scroll;