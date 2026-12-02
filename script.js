let villains = JSON.parse(localStorage.getItem("villains")) || [];

let editingId = null;

const form = document.getElementById("villainForm");

const nameInput = document.getElementById("name");
const abilityInput = document.getElementById("ability");
const locationInput = document.getElementById("location");
const threatInput = document.getElementById("threat");

const villainList = document.getElementById("villainList");


// SAVE DATA

function saveData() {
    localStorage.setItem("villains", JSON.stringify(villains));
}


// DISPLAY VILLAINS

function displayVillains() {

    const search = document.getElementById("search")
        .value.toLowerCase();

    const filter = document.getElementById("filter").value;

    villainList.innerHTML = "";

    const filteredVillains = villains.filter(v => {

        const matchesSearch =
            v.name.toLowerCase().includes(search) ||
            v.ability.toLowerCase().includes(search) ||
            v.location.toLowerCase().includes(search);

        const matchesThreat =
            filter === "All" || v.threat === filter;

        return matchesSearch && matchesThreat;
    });

    filteredVillains.forEach(v => {

        const div = document.createElement("div");
        div.className = "villain";

        const info = document.createElement("div");
        info.className = "villain-info";

        const title = document.createElement("h3");
        title.textContent = v.name;

        const ability = document.createElement("p");
        ability.textContent = "Ability: " + v.ability;

        const location = document.createElement("p");
        location.textContent = "Location: " + v.location;

        const threat = document.createElement("p");
        threat.textContent = "Threat Level: " + v.threat;

        info.append(title, ability, location, threat);

        const actions = document.createElement("div");

        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";

        editBtn.onclick = () => editVillain(v.id);

        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";

        deleteBtn.onclick = () => deleteVillain(v.id);

        actions.append(editBtn, deleteBtn);

        div.append(info, actions);

        villainList.appendChild(div);

    });

    updateDashboard();
}


// ADD OR UPDATE VILLAIN

form.addEventListener("submit", function(event) {

    event.preventDefault();

    const villain = {

        id: editingId || Date.now(),

        name: nameInput.value.trim(),

        ability: abilityInput.value.trim(),

        location: locationInput.value.trim(),

        threat: threatInput.value

    };

    if (editingId !== null) {

        const index = villains.findIndex(
            v => v.id === editingId
        );

        villains[index] = villain;

        editingId = null;

        document.getElementById("submitBtn").textContent =
            "Add Villain";

    } else {

        villains.push(villain);

    }

    saveData();

    form.reset();

    displayVillains();

});


// DELETE VILLAIN

function deleteVillain(id) {

    villains = villains.filter(v => v.id !== id);

    saveData();

    displayVillains();

}


// EDIT VILLAIN

function editVillain(id) {

    const villain = villains.find(v => v.id === id);

    nameInput.value = villain.name;

    abilityInput.value = villain.ability;

    locationInput.value = villain.location;

    threatInput.value = villain.threat;

    editingId = id;

    document.getElementById("submitBtn").textContent =
        "Update Villain";

}


// DASHBOARD STATISTICS

function updateDashboard() {

    document.getElementById("totalVillains").textContent =
        villains.length;

    document.getElementById("criticalThreats").textContent =
        villains.filter(v => v.threat === "Critical").length;

    document.getElementById("activeThreats").textContent =
        villains.filter(v =>
            v.threat === "High" || v.threat === "Critical"
        ).length;

}


// SEARCH AND FILTER

document.getElementById("search")
    .addEventListener("input", displayVillains);

document.getElementById("filter")
    .addEventListener("change", displayVillains);


// INITIAL DISPLAY

displayVillains();