// Clock tests for Minesweeper
// Copyright Lasse Lauwerys © 2023
// 9/1/2024

const displayBuilder = new DisplayBuilder();
const akka = displayBuilder.build();
document.body.appendChild(akka);

document.getElementById("size").onchange = () => {
    akka.querySelectorAll("div.segmentdisplay>div").forEach(element => {
        element.style.borderColor = "red";
    });
};