import { Trip, Vehicle, Settings, Employee, Project } from '../types';
import { calculateTripCosts, formatCurrency, formatDate, formatRoute, getCountriesString } from '../utils/calculations';

// Declaration for jspdf loaded via CDN
declare const jspdf: any;

/**
 * Loads a font that supports Central European characters (UTF-8).
 */
const loadCustomFont = async (doc: any) => {
  // Using a reliable source for Roboto-Regular
  const fontUrl = "https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Regular.ttf";
  try {
    const response = await fetch(fontUrl);
    if (!response.ok) throw new Error("Font fetch failed");
    const buffer = await response.arrayBuffer();
    const base64String = btoa(
      new Uint8Array(buffer)
        .reduce((data, byte) => data + String.fromCharCode(byte), '')
    );
    
    const fontFileName = "Roboto-Regular.ttf";
    doc.addFileToVFS(fontFileName, base64String);
    doc.addFont(fontFileName, "Roboto", "normal");
    doc.setFont("Roboto", "normal"); // Always set to normal
  } catch (e) {
    console.error("Failed to load custom font, fallback to standard", e);
    doc.setFont("helvetica");
  }
};

/**
 * Internal helper to draw a single trip detail on the current PDF page.
 */
const drawTripDetail = (
  doc: any,
  trip: Trip,
  vehicle: Vehicle | undefined,
  employee: Employee | undefined,
  project: Project | undefined,
  settings: Settings
) => {
  const calc = calculateTripCosts(trip, vehicle, settings);
  const isCompanyCar = vehicle?.ownershipType === 'company';

  // Header
  doc.setFontSize(22);
  doc.setFont("Roboto", "normal");
  doc.text("Cestovný príkaz a vyúčtovanie", 105, 20, { align: "center" });

  doc.setFontSize(10);
  doc.text(`ID: ${trip.id.substring(0, 8)}`, 190, 15, { align: "right" });
  doc.text(`Vygenerované: ${new Date().toLocaleDateString('sk-SK')}`, 105, 30, { align: "center" });

  // Section 1: Basic Info
  let y = 45;
  doc.setDrawColor(200);
  doc.line(20, y - 5, 190, y - 5);
  
  doc.setFontSize(12);
  doc.text("Údaje o ceste a osobe", 20, y);
  y += 10;
  
  doc.setFontSize(10);
  const leftX = 20;
  const rightX = 110;
  
  // Employee Info
  if (employee) {
    doc.text(`Meno a priezvisko:`, leftX, y);
    doc.text(employee.name, leftX + 40, y);
    doc.text(`Adresa:`, rightX, y);
    doc.text(employee.address, rightX + 40, y);
    y += 10;
  }

  doc.text(`Začiatok cesty:`, leftX, y);
  doc.text(formatDate(trip.dateStart), leftX + 40, y);
  
  doc.text(`Koniec cesty:`, rightX, y);
  doc.text(formatDate(trip.dateEnd), rightX + 40, y);
  y += 10;

  // Route visualization
  doc.text(`Trasa:`, leftX, y);
  const routeStr = formatRoute(trip);
  const splitRoute = doc.splitTextToSize(routeStr, 150);
  doc.text(splitRoute, leftX + 40, y);
  y += (splitRoute.length * 5) + 5;

  doc.text(`Krajiny:`, leftX, y);
  doc.text(getCountriesString(trip), leftX + 40, y);
  y += 10;

  if (project) {
    doc.text(`Zákazka:`, leftX, y);
    doc.text(`${project.code} - ${project.name}`, leftX + 40, y);
    y += 10;
  }

  doc.text(`Účel cesty:`, leftX, y);
  doc.text(trip.purpose, leftX + 40, y);
  y += 15;

  // Section 2: Vehicle
  doc.line(20, y - 5, 190, y - 5);
  doc.setFontSize(12);
  doc.text("Vozidlo", 20, y);
  y += 10;

  doc.setFontSize(10);
  const vehicleTitle = vehicle 
    ? `${vehicle.name} (${vehicle.spz}) - ${vehicle.ownershipType === 'company' ? 'Firemné' : 'Súkromné'}`
    : 'Neznáme';
  
  doc.text(`Vozidlo: ${vehicleTitle}`, leftX, y);
  doc.text(`Vzdialenosť: ${trip.distanceKm} km`, rightX, y);
  y += 10;
  
  if(trip.odometerStart || trip.odometerEnd) {
      doc.text(`Tachometer Štart: ${trip.odometerStart || '-'} km`, leftX, y);
      doc.text(`Tachometer Koniec: ${trip.odometerEnd || '-'} km`, rightX, y);
      y += 10;
  }

  doc.text(`Spotreba: ${vehicle?.consumption || 0} l/100km`, leftX, y);
  y += 15;

  // Section 3: Calculation Details
  doc.line(20, y - 5, 190, y - 5);
  doc.setFontSize(12);
  doc.text("Vyúčtovanie náhrad", 20, y);
  y += 10;

  const headers = ["Položka", "Výpočet", "Suma"];
  const data = [
    ["Trvanie cesty", `${calc.durationHours.toFixed(2)} hod.`, "-"],
    ["Stravné (Diéty)", "Podľa trvania a sadzby", formatCurrency(calc.mealAllowance)],
    ["Spotreba PHM", `${trip.distanceKm}km * ${vehicle?.consumption}l/100 * cena`, formatCurrency(calc.fuelCost)],
  ];

  if (!isCompanyCar) {
    data.push(
      ["Amortizácia", `${trip.distanceKm}km * ${settings.amortizationRate}€`, formatCurrency(calc.amortizationCost)]
    );
  } else {
    data.push(
      ["Amortizácia", "Firemné vozidlo (0€)", formatCurrency(0)]
    );
  }

  if (doc.autoTable) {
    doc.autoTable({
      startY: y,
      head: [headers],
      body: data,
      theme: 'striped',
      headStyles: { fillColor: [63, 81, 181], font: "Roboto", fontStyle: 'normal' },
      styles: { font: "Roboto", fontStyle: "normal" }, 
      margin: { left: 20, right: 20 }
    });
    y = doc.lastAutoTable.finalY + 15;
  } else {
    doc.setFont("Roboto", "normal");
    data.forEach(row => {
        doc.text(`${row[0]}: ${row[2]}`, 20, y);
        y += 7;
    });
    y += 10;
  }

  // Total
  doc.setFontSize(14);
  doc.text(`Celkom k úhrade: ${formatCurrency(calc.totalCost)}`, 190, y, { align: "right" });
  
  y += 30;

  // Signatures
  doc.setFontSize(10);
  
  if (y > 250) {
    doc.addPage();
    y = 40;
  }
  
  doc.line(20, y, 80, y);
  doc.text("Podpis zamestnanca", 20, y + 5);

  doc.line(120, y, 180, y);
  doc.text("Schválil (Podpis nadriadeného)", 120, y + 5);
};

export const generateTripPDF = async (
  trip: Trip, 
  vehicle: Vehicle | undefined, 
  employee: Employee | undefined,
  project: Project | undefined,
  settings: Settings
) => {
  if (!trip) return;
  const { jsPDF } = jspdf;
  const doc = new jsPDF();
  
  await loadCustomFont(doc);
  drawTripDetail(doc, trip, vehicle, employee, project, settings);
  doc.save(`cp-${trip.id.substring(0,6)}.pdf`);
};

export const generateSummaryPDF = async (
  trips: Trip[],
  employees: Employee[],
  vehicles: Vehicle[],
  projects: Project[],
  settings: Settings,
  reportName: string = "Súhrnné vyúčtovanie",
  status: string = "Návrh" // e.g., 'Schválené'
) => {
  if (trips.length === 0) return;

  const { jsPDF } = jspdf;
  const doc = new jsPDF('p'); // Portrait for summary report usually looks better with cover page
  
  await loadCustomFont(doc);

  // --- CALCUALTE TOTALS ---
  let grandTotal = 0;
  let totalKm = 0;
  let minDate = new Date(trips[0].dateStart).getTime();
  let maxDate = new Date(trips[0].dateEnd).getTime();

  const tableBody = trips.map(trip => {
    const vehicle = vehicles.find(v => v.id === trip.vehicleId);
    const calc = calculateTripCosts(trip, vehicle, settings);

    grandTotal += calc.totalCost;
    totalKm += trip.distanceKm;
    
    const tStart = new Date(trip.dateStart).getTime();
    const tEnd = new Date(trip.dateEnd).getTime();
    if(tStart < minDate) minDate = tStart;
    if(tEnd > maxDate) maxDate = tEnd;

    const dateStr = `${new Date(trip.dateStart).toLocaleDateString('sk-SK')}\n${new Date(trip.dateStart).toLocaleTimeString('sk-SK', {hour:'2-digit', minute:'2-digit'})}`;
    const otherCosts = calc.fuelCost + calc.amortizationCost;

    return [
      dateStr,
      formatRoute(trip),
      trip.purpose,
      vehicle ? vehicle.spz : '?',
      trip.distanceKm,
      formatCurrency(calc.mealAllowance),
      formatCurrency(otherCosts),
      formatCurrency(calc.totalCost)
    ];
  });

  tableBody.push([
    "", "", "", "", "", "", "SPOLU", 
    formatCurrency(grandTotal)
  ]);

  // --- COVER PAGE SECTION ---
  let y = 30;

  // Header
  doc.setFontSize(24);
  doc.setFont("Roboto", "normal");
  doc.text("Súhrnné vyúčtovanie pracovných ciest", 105, y, { align: "center" });
  y += 20;

  // Meta Info Box
  doc.setDrawColor(220);
  doc.setFillColor(250, 250, 250);
  doc.roundedRect(20, y, 170, 75, 3, 3, 'FD');
  
  y += 15;
  doc.setFontSize(12);
  doc.text("Názov reportu:", 30, y);
  doc.setFontSize(12); // Simulate bold if needed by larger font or stick to normal
  doc.text(reportName, 80, y);
  
  y += 10;
  doc.setFontSize(12);
  doc.text("Dátum vyhotovenia:", 30, y);
  doc.text(new Date().toLocaleDateString('sk-SK'), 80, y);

  y += 10;
  doc.text("Stav vyúčtovania:", 30, y);
  doc.setTextColor(status === 'approved' || status === 'Schválené' ? 0 : 100, status === 'approved' || status === 'Schválené' ? 128 : 100, 0);
  doc.text(status === 'approved' ? 'Schválené' : (status === 'Schválené' ? 'Schválené' : 'Návrh'), 80, y);
  doc.setTextColor(0,0,0);

  y += 10;
  doc.text("Obdobie ciest:", 30, y);
  doc.text(`${new Date(minDate).toLocaleDateString('sk-SK')} - ${new Date(maxDate).toLocaleDateString('sk-SK')}`, 80, y);

  y += 15;
  doc.line(30, y, 180, y); // Separator
  y += 10;

  // Big Totals
  doc.setFontSize(14);
  doc.text("Celkom k úhrade:", 30, y);
  doc.setFontSize(18);
  doc.text(formatCurrency(grandTotal), 80, y);

  doc.setFontSize(12);
  doc.text(`(Počet ciest: ${trips.length}, Celkom km: ${totalKm} km)`, 190, y, { align: 'right' });

  y += 30;

  // Signatures on Cover Page
  doc.setFontSize(10);
  doc.text("Vyhotovil (Zamestnanec):", 30, y);
  doc.text("Schválil (Nadriadený):", 120, y);
  
  y += 15;
  doc.line(30, y, 90, y); // Line 1
  doc.line(120, y, 180, y); // Line 2
  
  y += 20;

  // --- TRIPS TABLE ---
  doc.setFontSize(14);
  doc.text("Detailný rozpis ciest", 20, y);
  y += 5;

  const tableHead = [
    ["Dátum", "Trasa", "Účel", "Vozidlo", "Km", "Stravné", "Náhrady", "Spolu"]
  ];

  if (doc.autoTable) {
    doc.autoTable({
      startY: y,
      head: tableHead,
      body: tableBody,
      theme: 'grid',
      headStyles: { fillColor: [33, 33, 33], font: 'Roboto', fontStyle: 'normal' },
      styles: { font: "Roboto", fontStyle: "normal", fontSize: 9, cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 22 }, // Date
        1: { cellWidth: 'auto' }, // Route
        4: { halign: 'right', cellWidth: 15 }, // Km
        5: { halign: 'right', cellWidth: 18 }, // Stravne
        6: { halign: 'right', cellWidth: 18 }, // Nahrady
        7: { halign: 'right', fontStyle: 'normal', cellWidth: 20 } // Spolu
      },
      didParseCell: (data: any) => {
          if (data.row.index === tableBody.length - 1) {
              data.cell.styles.fontStyle = 'normal';
              data.cell.styles.fillColor = [240, 240, 240];
          }
      }
    });
  }

  doc.save(`${reportName.replace(/\s+/g, '_').toLowerCase()}.pdf`);
};
