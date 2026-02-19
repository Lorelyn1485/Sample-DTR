document.addEventListener("DOMContentLoaded", () => {

  const dtrForm = document.getElementById("dtrForm");
  const date = document.getElementById("date");
  const name = document.getElementById("name");
  const remarks = document.getElementById("remarks");

  const dtrTable = document.getElementById("dtrTable");
  const mobileCards = document.getElementById("mobileCards");
  const search = document.getElementById("search");

  const clearBtn = document.getElementById("clearBtn");
  const deleteAllBtn = document.getElementById("deleteAllBtn");
  const overallHoursEl = document.getElementById("overallHours");

  const toggleBtn = document.getElementById("toggleRecords");
  const tableWrap = document.querySelector(".tableWrap");
  const exportPDFBtn = document.getElementById("exportPDF");

  // ✅ MONTH FILTER ELEMENT
  const monthFilter = document.getElementById("monthFilter");

  let dtrRecords = JSON.parse(localStorage.getItem("dtrRecords")) || [];
  let editIndex = null;

  // ✅ SELECTED MONTH VALUE (YYYY-MM)
  let selectedMonth = "";

  // =================== MODALS ===================
  const editModal = document.getElementById("editModal");
  const editForm = document.getElementById("editForm");
  const editDate = document.getElementById("editDate");
  const editName = document.getElementById("editName");
  const editTimeIn = document.getElementById("editTimeIn");
  const editTimeOut = document.getElementById("editTimeOut");
  const editRemarks = document.getElementById("editRemarks");
  let editModalIndex = null;

  const deleteModal = document.getElementById("deleteModal");
  const closeDeleteModal = document.getElementById("closeDeleteModal");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const deleteText = document.getElementById("deleteText");
  let deleteIndex = null;

  // =================== MESSAGE BOX ===================
  function showMsg(message, type = "success") {
    const msgBox = document.getElementById("msgBox");
    if (!msgBox) return;
    msgBox.textContent = message;
    msgBox.className = `msgBox ${type}`;
    msgBox.style.display = "block";
    setTimeout(() => { msgBox.style.display = "none"; }, 2500);
  }

  // =================== STORAGE ===================
  function saveToStorage() {
    localStorage.setItem("dtrRecords", JSON.stringify(dtrRecords));
  }

  // =================== MONTH FILTER HELPERS ===================
  function getMonthKey(dateString) {
    // dateString example: "2026-03-05"
    const d = new Date(dateString);
    if (isNaN(d)) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  function filterByMonth(records, monthKey) {
    if (!monthKey) return records; // if no month selected, show all
    return records.filter(r => getMonthKey(r.date) === monthKey);
  }

  // ✅ MONTH LABEL WORD FORMAT (February 2026)
  function formatMonthWord(monthKey) {
    if (!monthKey) return "ALL MONTHS";

    const [year, month] = monthKey.split("-");
    const monthNames = [
      "January","February","March","April","May","June",
      "July","August","September","October","November","December"
    ];

    const monthName = monthNames[parseInt(month, 10) - 1] || "";
    return `${monthName} ${year}`;
  }

  // =================== TIME UTILITIES ===================
  function computeHours(inTime, outTime) {
    if (!inTime || !outTime) return "0.00";
    let [ih, im] = inTime.split(":").map(Number);
    let [oh, om] = outTime.split(":").map(Number);
    let inM = ih * 60 + im;
    let outM = oh * 60 + om;
    if (outM < inM) outM += 24 * 60;
    return ((outM - inM) / 60).toFixed(2);
  }

  function formatTime12(time24) {
    if (!time24) return "";
    let [h, m] = time24.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m.toString().padStart(2,"0")} ${ampm}`;
  }

  function getCurrentTime24() {
    const now = new Date();
    return `${now.getHours().toString().padStart(2,"0")}:${now.getMinutes().toString().padStart(2,"0")}`;
  }

  // =================== MONTH FILTER EVENT ===================
  if (monthFilter) {
    monthFilter.addEventListener("change", () => {
      selectedMonth = monthFilter.value; // format: YYYY-MM
      renderTable();
    });
  }

  // =================== TIME IN ===================
  document.getElementById("btnTimeIn").addEventListener("click", () => {
    // Prevent Time In if last record has no Time Out
    const pending = dtrRecords.find(r => !r.timeOut);
    if (pending) {
      showMsg(`⚠️ You must Time Out for "${pending.name}" on ${pending.date} before Timing In again.`, "error");
      return;
    }

    const currentTime = getCurrentTime24();
    const today = new Date().toISOString().slice(0,10);
    const nameVal = name.value.trim();
    const remarksVal = remarks.value.trim();
    if (!nameVal) { showMsg("⚠️ Error: Please enter your name before timing in.", "error"); name.focus(); return; }

    const newRecord = { date: today, name: nameVal, timeIn: currentTime, timeOut: "", remarks: remarksVal };
    dtrRecords.push(newRecord);
    saveToStorage();
    renderTable();
    showMsg(`✅ Time In recorded for ${nameVal} at ${formatTime12(currentTime)}`, "success");
    remarks.value = "";
  });

  // =================== TIME OUT ===================
  document.getElementById("btnTimeOut").addEventListener("click", () => {
    const lastPending = dtrRecords.slice().reverse().find(r => !r.timeOut);
    if (!lastPending) { showMsg("⚠️ Error: No pending Time In record found!", "error"); return; }
    const currentTime = getCurrentTime24();
    lastPending.timeOut = currentTime;
    saveToStorage();
    renderTable();
    showMsg(`✅ Time Out recorded for ${lastPending.name} at ${formatTime12(currentTime)}`, "success");
  });

  // =================== TOGGLE ===================
  toggleBtn.addEventListener("click", () => {
    const isHidden = tableWrap.style.display === "none" && mobileCards.style.display === "none";
    if (isHidden) {
      if (window.innerWidth <= 650) mobileCards.style.display = "flex";
      else tableWrap.style.display = "block";
      toggleBtn.textContent = "Hide Records";
    } else {
      tableWrap.style.display = "none";
      mobileCards.style.display = "none";
      toggleBtn.textContent = "Show Records";
    }
  });

  window.addEventListener("resize", () => {
    if (tableWrap.style.display !== "none" && window.innerWidth <= 650) { tableWrap.style.display = "none"; mobileCards.style.display = "flex"; }
    else if (tableWrap.style.display !== "none" && window.innerWidth > 650) { tableWrap.style.display = "block"; mobileCards.style.display = "none"; }
  });

  // =================== RENDER TABLE ===================
  function renderTable(records = dtrRecords) {

    // ✅ APPLY MONTH FILTER FIRST
    let filteredByMonth = filterByMonth(records, selectedMonth);

    // ✅ APPLY SEARCH ON TOP OF MONTH FILTER
    const keyword = search.value.toLowerCase().trim();
    if (keyword) {
      filteredByMonth = filteredByMonth.filter(record =>
        record.name.toLowerCase().includes(keyword) ||
        record.date.includes(keyword) ||
        (record.remarks && record.remarks.toLowerCase().includes(keyword))
      );
    }

    dtrTable.innerHTML = "";
    let overall = 0;

    if (filteredByMonth.length === 0) {
      dtrTable.innerHTML = `<tr><td colspan="7" style="padding:18px;color:#666;">No records found.</td></tr>`;
      overallHoursEl.textContent = "0.00";
      mobileCards.innerHTML = "<p style='text-align:center;color:#666;'>No records found.</p>";
      return;
    }

    filteredByMonth.forEach((record,index)=>{
      const total = computeHours(record.timeIn, record.timeOut);
      overall += Number(total);
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${record.date}</td>
        <td>${record.name}</td>
        <td>${formatTime12(record.timeIn)}</td>
        <td>${formatTime12(record.timeOut)}</td>
        <td>${total}</td>
        <td>${record.remarks || ""}</td>
        <td>
          <div class="actionBtns">
            <button class="editBtn" data-index="${dtrRecords.indexOf(record)}">Edit</button>
            <button class="deleteBtn" data-index="${dtrRecords.indexOf(record)}">Delete</button>
          </div>
        </td>`;
      dtrTable.appendChild(row);
    });

    overallHoursEl.textContent = overall.toFixed(2);
    renderMobileCards(filteredByMonth);
  }

  // =================== SEARCH ===================
  search.addEventListener("input", () => {
    renderTable();
  });

  // =================== MOBILE CARDS ===================
  function renderMobileCards(records=dtrRecords){
    mobileCards.innerHTML = "";
    if(records.length===0) return;

    records.forEach((record,index)=>{
      const total = computeHours(record.timeIn,record.timeOut);
      const card = document.createElement("div");
      card.className = "dtrCard";
      card.innerHTML = `
        <div class="cardTop">
          <span>${record.name}</span>
          <span>${record.date}</span>
        </div>
        <div class="infoGrid">
          <div class="infoBox"><span>Time In</span><strong>${formatTime12(record.timeIn)}</strong></div>
          <div class="infoBox"><span>Time Out</span><strong>${formatTime12(record.timeOut)}</strong></div>
          <div class="infoBox"><span>Total Hours</span><strong>${total}</strong></div>
        </div>
        ${record.remarks?`<div class="remarks"><strong>Remarks:</strong> ${record.remarks}</div>`:""}
        <div class="cardActions">
          <button class="editBtn" data-index="${dtrRecords.indexOf(record)}">Edit</button>
          <button class="deleteBtn" data-index="${dtrRecords.indexOf(record)}">Delete</button>
        </div>`;
      mobileCards.appendChild(card);
    });
  }

  // =================== TABLE BUTTONS ===================
  function handleButtons(e){
    const btn = e.target;
    if(!btn.classList.contains("editBtn") && !btn.classList.contains("deleteBtn")) return;
    const index = btn.getAttribute("data-index");
    const record = dtrRecords[index];

    if(btn.classList.contains("editBtn")){
      editDate.value = record.date;
      editName.value = record.name;
      editTimeIn.value = record.timeIn;
      editTimeOut.value = record.timeOut;
      editRemarks.value = record.remarks;
      editModalIndex = index;
      editModal.style.display = "block";
    }

    if (btn.classList.contains("deleteBtn")) {
      deleteIndex = index;
      deleteText.textContent = `Are you sure you want to delete the record of "${record.name}" on ${record.date}?`;
      deleteModal.style.display = "block";
    }
  }

  dtrTable.addEventListener("click", handleButtons);
  mobileCards.addEventListener("click", handleButtons);

  // =================== EDIT MODAL ===================
  function closeEditModal() { editModal.style.display = "none"; editModalIndex = null; }
  const closeEditBtn = editModal.querySelector(".close");
  if (closeEditBtn) closeEditBtn.addEventListener("click", closeEditModal);
  window.addEventListener("click", (e) => { if(e.target===editModal) closeEditModal(); });

  editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const updatedName = editName.value.trim();
    const updatedRemarks = editRemarks.value.trim();
    if (!updatedName) { showMsg("⚠️ Error: Name cannot be empty.", "error"); editName.focus(); return; }
    const updatedRecord = { date: editDate.value, name: updatedName, timeIn: editTimeIn.value, timeOut: editTimeOut.value, remarks: updatedRemarks };
    if (editModalIndex !== null) dtrRecords[editModalIndex] = updatedRecord;
    showMsg(`✅ Record updated for ${updatedName} on ${editDate.value}`, "success");
    saveToStorage();
    renderTable();
    closeEditModal();
  });

  // =================== DELETE MODAL ===================
  function closeDelete() { deleteModal.style.display = "none"; deleteIndex=null; }
  closeDeleteModal.addEventListener("click", closeDelete);
  cancelDeleteBtn.addEventListener("click", closeDelete);
  window.addEventListener("click", (e) => { if(e.target===deleteModal) closeDelete(); });
  confirmDeleteBtn.addEventListener("click", () => { 
    if(deleteIndex!==null) { dtrRecords.splice(deleteIndex,1); saveToStorage(); renderTable(); closeDelete(); }
  });

  // =================== EXPORT PDF ===================
  if (exportPDFBtn) {
    exportPDFBtn.addEventListener("click", () => {

      // ✅ APPLY MONTH FILTER IN EXPORT
      const recordsToExport = filterByMonth(dtrRecords, selectedMonth);

      if (!recordsToExport.length) {
        showMsg("⚠️ Error: No records found for this month to export.", "error");
        return;
      }

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF("p", "pt", "a4");
      const empName = "SABANAL, LORELYN";

      const totalHoursSum = recordsToExport.reduce(
        (sum, r) => sum + parseFloat(computeHours(r.timeIn, r.timeOut) || 0),
        0
      );

      doc.setFontSize(10); doc.setFont("helvetica","normal"); doc.text("Civil Service Form No. 48",40,40);
      doc.setFontSize(14); doc.setFont("helvetica","bold"); doc.text("DAILY TIME RECORD",300,60,{align:"center"});
      doc.setFontSize(11); doc.text(empName,300,82,{align:"center"}); doc.line(150,85,450,85);
      doc.setFontSize(8); doc.setFont("helvetica","normal"); doc.text("(Name)",300,95,{align:"center"});

      // ✅ DISPLAY MONTH IN WORDS (February 2026)
      const monthLabel = formatMonthWord(selectedMonth);

      doc.setFontSize(10);
      doc.text("For the month of:",40,115);
      doc.text(monthLabel,150,115);

      doc.text("Official hours for arrival and departure:",40,130); doc.line(220,130,350,130);

      const headers=[["Date","Arrival","Departure","Total Hours","Remarks"]];

      const data = recordsToExport.map(r => [
        r.date,
        formatTime12(r.timeIn),
        formatTime12(r.timeOut),
        computeHours(r.timeIn, r.timeOut),
        r.remarks || ""
      ]);

      // ✅ TOTAL ROW
      data.push([
        { content: "TOTAL HOURS", colSpan: 4, styles: { halign: "right", fontStyle: "bold" } },
        { content: totalHoursSum.toFixed(2), styles: { fontStyle: "bold", halign: "center" } }
      ]);

      doc.autoTable({
        head: headers,
        body: data,
        startY:150,
        theme:'grid',
        styles:{fontSize:8,halign:'center'},
        headStyles:{fillColor:[255,255,255],textColor:[0,0,0],lineWidth:1},
        columnStyles:{0:{cellWidth:70},4:{cellWidth:160}}
      });

      const finalY=doc.lastAutoTable.finalY;
      doc.setFontSize(9); doc.setFont("helvetica","normal");
      doc.text("I certify on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily",40,finalY+30);
      doc.text("at the time of arrival and departure from office.",40,finalY+42);
      doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text(empName,300,finalY+75,{align:"center"});
      doc.line(180,finalY+78,420,finalY+78); doc.setFontSize(9); doc.setFont("helvetica","normal");
      doc.text("Signature of Employee",300,finalY+90,{align:"center"});
      doc.text("Verified as to the prescribed office hours:",40,finalY+115);
      doc.line(180,finalY+140,420,finalY+140);
      doc.text("In Charge",300,finalY+152,{align:"center"});

      // ✅ FILE NAME ALSO IN WORDS
      doc.save(`Sabanal_DTR_${monthLabel}.pdf`);
      showMsg("📄 PDF exported successfully!","success");
    });
  }

  renderTable();
});
