import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Eraser, ShieldCheck } from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import '../medical-form.css';

type Answers = Record<string, string>;

const steps = [
  'Informations personnelles',
  'Intervention souhaitée',
  'Antécédents médicaux',
  'Antécédents chirurgicaux',
  'Allergies', 
  'Traitements et médicaments', 
  'Habitudes de vie',
  'Situation gynécologique',
  'Informations complémentaires',
  'Confirmation',
];

const conditionOptions = [
  'Diabète',
  'Hypertension artérielle',
  'Maladie cardiaque',
  'Maladie respiratoire / asthme',
  'Maladie thyroïdienne',
  'Maladie rénale ou hépatique',
  'Autre',
];

const allergyOptions = [
  'Médicaments',
  'Antibiotiques',
  'Anesthésiques',
  'Latex',
  'Iode / produits de contraste',
  'Aliments',
  'Autres',
];

const accouchementOptions = [
  'Voie basse',
  'Césarienne',
  'Les deux',
];

const certification =
  "Je certifie que les informations communiquées sont exactes et complètes, à ma connaissance. J'autorise Perla Body Sculpt à transmettre ces renseignements à l'équipe médicale concernée pour l'étude de mon dossier et la préparation de ma prise en charge.";

const disclaimer =
  "Ce questionnaire permet un premier recueil d'informations et ne remplace pas une consultation médicale. L'autorisation de l'intervention relève exclusivement du chirurgien et de l'anesthésiste après examen clinique et réalisation des examens nécessaires.";

function Field({
  label,
  name,
  type = 'text',
  value,
  onChange,
  required = false,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="medical-field">
      <span>{label}{required && <span className="medical-required"> *</span>}</span>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
      />
    </label>
  );
}

function TextAreaField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
}) {
  return (
    <label className="medical-field medical-field-wide">
      <span>{label}</span>
      <textarea name={name} value={value} onChange={onChange} rows={4} />
    </label>
  );
}

function YesNo({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <fieldset className="medical-choice">
      <legend>{label}</legend>
      <div className="medical-choice-options">
        {['Oui', 'Non'].map((option) => (
          <label className={`medical-choice-option ${value === option ? 'is-selected' : ''}`} key={option}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(name, option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ToggleList({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
}) {
  return (
    <div className="medical-checkbox-grid">
      {options.map((option) => (
        <label className={`medical-check-option ${selected.includes(option) ? 'is-selected' : ''}`} key={option}>
          <input
            type="checkbox"
            checked={selected.includes(option)}
            onChange={() => onToggle(option)}
          />
          <span className="medical-checkmark"><Check size={14} /></span>
          <span>{option}</span>
        </label>
      ))}
    </div>
  );
}

async function createQuestionnairePdf(
  answers: Answers,
  conditions: string[],
  allergies: string[],
  accouchements: string[],
  signatureData: string,
) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const pageSize: [number, number] = [595.28, 841.89];
  const margin = 40;
  const contentWidth = pageSize[0] - margin * 2;
  
  const textColor = rgb(0.2, 0.18, 0.16);
  const accentColor = rgb(0.45, 0.33, 0.22);
  const borderColor = rgb(0.85, 0.8, 0.75);
  const mutedFill = rgb(0.98, 0.96, 0.93);

  const safeText = (text: string) =>
    text
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/…/g, '...')
      .replace(/[^\u0000-\u00FF€]/g, '?');

  const wrapText = (text: string, maxWidth: number, font: typeof regular, size: number) => {
    const words = safeText(text).split(/\s+/).filter(Boolean);
    const lines: string[] = [];

    for (const word of words) {
      const currentLine = lines.length ? lines[lines.length - 1] : '';
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        if (lines.length) lines[lines.length - 1] = candidate;
        else lines.push(candidate);
        continue;
      }

      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        lines.push(word);
        continue;
      }

      let fragment = '';
      for (const character of word) {
        const nextFragment = fragment + character;
        if (font.widthOfTextAtSize(nextFragment, size) > maxWidth && fragment) {
          lines.push(fragment);
          fragment = character;
        } else {
          fragment = nextFragment;
        }
      }
      if (fragment) lines.push(fragment);
    }
    return lines;
  };

  const drawTextAtTop = (
    page: ReturnType<typeof pdf.addPage>,
    text: string,
    x: number,
    top: number,
    size: number,
    font = regular,
    color = textColor,
  ) => {
    page.drawText(safeText(text), {
      x,
      y: pageSize[1] - top - size,
      size,
      font,
      color,
    });
  };

  const drawCheckbox = (
    page: ReturnType<typeof pdf.addPage>,
    x: number,
    top: number,
    isChecked: boolean,
    label: string,
    size = 7.5,
  ) => {
    const boxSize = 9;
    const boxY = pageSize[1] - top - boxSize;
    page.drawRectangle({
      x,
      y: boxY,
      width: boxSize,
      height: boxSize,
      borderColor,
      borderWidth: 0.8,
    });
    if (isChecked) {
      page.drawLine({
        start: { x: x + 1.5, y: boxY + 1.5 },
        end: { x: x + boxSize - 1.5, y: boxY + boxSize - 1.5 },
        color: textColor,
        thickness: 1,
      });
      page.drawLine({
        start: { x: x + 1.5, y: boxY + boxSize - 1.5 },
        end: { x: x + boxSize - 1.5, y: boxY + 1.5 },
        color: textColor,
        thickness: 1,
      });
    }
    drawTextAtTop(page, label, x + boxSize + 4, top + 1, size);
    return boxSize + 4 + regular.widthOfTextAtSize(safeText(label), size);
  };

  type TableCheckbox = { label: string; isChecked: boolean };
  type TableCell = {
    text: string;
    width: number;
    align?: 'left' | 'center' | 'right';
    isChecked?: boolean;
    checkboxes?: TableCheckbox[];
  };

  const checkboxGroupWidth = (checkboxes: TableCheckbox[]) =>
    checkboxes.reduce(
      (width, checkbox) => width + 9 + 4 + regular.widthOfTextAtSize(safeText(checkbox.label), 7.5) + 10,
      0,
    );

  const drawTableRow = (
    page: ReturnType<typeof pdf.addPage>,
    top: number,
    cells: TableCell[],
  ) => {
    const fontSize = 7.5;
    const lineHeight = 9;
    const linesByCell = cells.map((cell) => {
      const checkboxes = cell.checkboxes || (cell.isChecked !== undefined
        ? [{ label: cell.text, isChecked: cell.isChecked }]
        : []);
      const reservedWidth = checkboxes.length ? checkboxGroupWidth(checkboxes) : 0;
      const textWidth = cell.width - 12 - (cell.checkboxes && cell.text ? reservedWidth : 0);
      return cell.text && cell.isChecked === undefined
        ? wrapText(cell.text, Math.max(20, textWidth), regular, fontSize)
        : [];
    });
    const rowHeight = Math.max(17, ...linesByCell.map((lines) => lines.length * lineHeight + 8));
    const bottom = pageSize[1] - top - rowHeight;
    
    page.drawRectangle({
      x: margin,
      y: bottom,
      width: cells.reduce((width, cell) => width + cell.width, 0),
      height: rowHeight,
      borderColor,
      borderWidth: 0.7,
    });

    let x = margin;
    cells.forEach((cell, index) => {
      const checkboxes = cell.checkboxes || (cell.isChecked !== undefined
        ? [{ label: cell.text, isChecked: cell.isChecked }]
        : []);
      const lines = linesByCell[index];
      const textTop = top + Math.max(4, (rowHeight - lines.length * lineHeight) / 2);

      if (cell.text && cell.isChecked === undefined) {
        lines.forEach((line, lineIndex) => {
          const lineWidth = regular.widthOfTextAtSize(line, fontSize);
          const textX = cell.align === 'center'
            ? x + (cell.width - lineWidth) / 2
            : cell.align === 'right'
              ? x + cell.width - lineWidth - 6
              : x + 6;
          drawTextAtTop(page, line, textX, textTop + lineIndex * lineHeight, fontSize);
        });
      }

      if (checkboxes.length) {
        const totalWidth = checkboxGroupWidth(checkboxes) - 10;
        let checkboxX = cell.text && cell.checkboxes
          ? x + cell.width - totalWidth - 5
          : x + 6;
        const checkboxTop = top + (rowHeight - 9) / 2;
        checkboxes.forEach((checkbox) => {
          checkboxX += drawCheckbox(page, checkboxX, checkboxTop, checkbox.isChecked, checkbox.label) + 6;
        });
      }

      x += cell.width;
      if (index < cells.length - 1) {
        page.drawLine({
          start: { x, y: bottom },
          end: { x, y: bottom + rowHeight },
          color: borderColor,
          thickness: 0.7,
        });
      }
    });
    return rowHeight;
  };

  const drawTextBox = (
    page: ReturnType<typeof pdf.addPage>,
    top: number,
    label: string,
    value: string | undefined,
    minimumHeight = 42,
  ) => {
    const size = 7.5;
    const labelLines = wrapText(label, contentWidth - 14, bold, size);
    const valueLines = value?.trim() ? wrapText(value.trim(), contentWidth - 14, regular, size) : [];
    const height = Math.max(minimumHeight, 7 + labelLines.length * 8 + Math.max(1, valueLines.length) * 8 + 6);
    page.drawRectangle({
      x: margin,
      y: pageSize[1] - top - height,
      width: contentWidth,
      height,
      borderColor,
      borderWidth: 0.7,
    });
    let lineTop = top + 4;
    labelLines.forEach((line) => {
      drawTextAtTop(page, line, margin + 7, lineTop, size, bold);
      lineTop += 8;
    });
    valueLines.forEach((line) => {
      drawTextAtTop(page, line, margin + 7, lineTop, size);
      lineTop += 8;
    });
    return height;
  };

  const drawSectionHeading = (page: ReturnType<typeof pdf.addPage>, top: number, title: string) => {
    page.drawRectangle({
      x: margin,
      y: pageSize[1] - top - 17,
      width: contentWidth,
      height: 17,
      color: mutedFill,
    });
    drawTextAtTop(page, title, margin + 6, top + 2, 12, bold, accentColor);
    page.drawLine({
      start: { x: margin, y: pageSize[1] - top - 17 },
      end: { x: margin + contentWidth, y: pageSize[1] - top - 17 },
      color: borderColor,
      thickness: 0.7,
    });
    return top + 17;
  };

  const yesNo = (name: string): TableCheckbox[] => [
    { label: 'Oui', isChecked: answers[name] === 'Oui' },
    { label: 'Non', isChecked: answers[name] === 'Non' },
  ];

  const drawChoiceRow = (
    page: ReturnType<typeof pdf.addPage>,
    top: number,
    question: string,
    answerName: string,
    twoColumn = false,
  ) => {
    const checkboxes = yesNo(answerName);
    return twoColumn
      ? drawTableRow(page, top, [
          { text: question, width: contentWidth - 135 },
          { text: '', width: 135, checkboxes },
        ])
      : drawTableRow(page, top, [{ text: question, width: contentWidth, checkboxes }]);
  };

  const drawCheckboxGrid = (
    page: ReturnType<typeof pdf.addPage>,
    top: number,
    items: string[],
    selected: string[],
    columns: number,
  ) => {
    const columnWidth = contentWidth / columns;
    const rowHeight = 14;
    items.forEach((item, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const isOther = item === 'Autre' || item === 'Autres';
      const checked = selected.includes(item) || (isOther && selected.some((value) => value.startsWith('Autres :') || value.startsWith('Autre :')));
      drawCheckbox(page, margin + column * columnWidth, top + row * rowHeight, checked, item);
    });
    return Math.ceil(items.length / columns) * rowHeight;
  };

  const pages = [pdf.addPage(pageSize), pdf.addPage(pageSize)];
  let page = pages[0];
  let cursor = 38;

  // Logo
  const logoBytes = await fetch('/perla-logo-full.png').then(res => res.arrayBuffer());
  const logoImage = await pdf.embedPng(logoBytes);
  page.drawImage(logoImage, {
    x: margin,
    y: pageSize[1] - cursor - 40,
    width: 60,
    height: 60,
  });

  const titleText = 'FICHE DE RENSEIGNEMENTS';
  const subtitleText = 'MÉDICAUX – PRÉOPÉRATOIRES';
  const titleWidth = bold.widthOfTextAtSize(titleText, 14);
  const subtitleWidth = bold.widthOfTextAtSize(subtitleText, 14);
  const centerX = margin + 60 + (contentWidth - 60 - titleWidth) / 2;

  drawTextAtTop(page, titleText, centerX, cursor + 10, 14, bold, accentColor);
  drawTextAtTop(page, subtitleText, centerX + (titleWidth - subtitleWidth)/2, cursor + 28, 14, bold, accentColor);
  cursor += 55;

  drawTextAtTop(
    page,
    "Chère Madame, merci de répondre avec précision afin de permettre à l'équipe médicale d'étudier votre dossier.",
    margin,
    cursor,
    9,
    italic,
    textColor
  );
  cursor += 20;

  cursor = drawSectionHeading(page, cursor, '1. INFORMATIONS PERSONNELLES');
  
  // N7awlou "Avez-vous des enfants ?" mel houni
  const personalRows: TableCell[][] = [
    [
      { text: `Nom et prénom : ${answers.fullName || ''}`, width: contentWidth / 2 },
      { text: `Date de naissance : ${answers.birthDate || ''}`, width: contentWidth / 2 },
    ],
    [
      { text: `Âge : ${answers.age || ''}`, width: contentWidth / 2 },
      { text: `Pays de résidence : ${answers.country || ''}`, width: contentWidth / 2 },
    ],
    [
      { text: `Numéro WhatsApp : ${answers.whatsapp || ''}`, width: contentWidth / 2 },
      { text: `Taille : ${answers.height ? `${answers.height} cm` : ''}`, width: contentWidth / 2 },
    ],
    [
      { text: `Poids actuel : ${answers.weight ? `${answers.weight} kg` : ''}`, width: contentWidth / 2 },
      { text: 'Poids stable ?', width: contentWidth / 2, checkboxes: yesNo('stableWeight') },
    ],
  ];
  personalRows.forEach((row) => {
    cursor += drawTableRow(page, cursor, row);
  });
  cursor += 8;

  cursor = drawSectionHeading(page, cursor, '2. INTERVENTION SOUHAITÉE');
  cursor += drawTableRow(page, cursor, [{
    text: `Intervention souhaitée : ${answers.procedure || ''}`,
    width: contentWidth,
  }]);
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà subi cette intervention ?', 'hadProcedure');
  cursor += drawTableRow(page, cursor, [{
    text: `Date souhaitée pour l'intervention : ${answers.desiredDate || ''}`,
    width: contentWidth,
  }]);
  cursor += drawChoiceRow(
    page,
    cursor,
    'Avez-vous déjà consulté un chirurgien pour cette intervention ?',
    'consultedSurgeon',
  );
  cursor += 8;

  cursor = drawSectionHeading(page, cursor, '3. ANTÉCÉDENTS MÉDICAUX');
  drawTextAtTop(
    page,
    "Souffrez-vous actuellement ou avez-vous déjà souffert de l'une des maladies suivantes ?",
    margin,
    cursor,
    8,
  );
  cursor += 13;
  cursor += drawCheckboxGrid(
    page,
    cursor,
    conditionOptions,
    conditions,
    3,
  );
  cursor += 2;
  cursor += drawChoiceRow(page, cursor, "Souffrez-vous d'anémie ou d'un manque de fer ?", 'anemia', true);
  cursor += drawChoiceRow(page, cursor, 'Antécédents de coagulation, phlébite, thrombose ou embolie pulmonaire ?', 'clotting', true);
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà eu des complications médicales importantes ?', 'medicalComplications', true);
  cursor += drawChoiceRow(page, cursor, 'Avez-vous des allergies médicamenteuses ou autres ?', 'hasAllergies', true);
  cursor += 4;
  cursor += drawTextBox(
    page,
    cursor,
    'Si oui, précisez les maladies, allergies et traitements :',
    answers.medicalDetails,
    30,
  );
  cursor += 8;

  cursor = drawSectionHeading(page, cursor, '4. ANTÉCÉDENTS CHIRURGICAUX ET ANESTHÉSIQUES');
  cursor += drawTextBox(
    page,
    cursor,
    'Interventions chirurgicales antérieures (lesquelles et dates) :',
    answers.previousOperations,
    30,
  );
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà été opérée sous anesthésie générale ?', 'generalAnesthesia');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous présenté une complication pendant ou après une anesthésie ?', 'anesthesiaComplications');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà eu des problèmes de cicatrisation ?', 'healingProblems');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà reçu une transfusion sanguine ?', 'transfusion');

  page = pages[1];
  cursor = 40;
  cursor = drawSectionHeading(page, cursor, '5. ALLERGIES');
  cursor += drawChoiceRow(page, cursor, 'Présentez-vous des allergies ?', 'hasAllergies');
  drawTextAtTop(page, 'Si oui, à quoi êtes-vous allergique ?', margin, cursor + 2, 8, bold);
  cursor += 14;
  cursor += drawCheckboxGrid(page, cursor, allergyOptions, allergies, 2);
  const otherAllergy = allergies.find((value) => value.startsWith('Autres :') || value.startsWith('Autre :'));
  if (otherAllergy) {
    cursor += drawTextBox(
      page,
      cursor,
      "Précisez l'autre allergie :",
      otherAllergy.replace(/^Autres? :\s*/, ''),
      30,
    );
  }
  cursor += drawChoiceRow(
    page,
    cursor,
    'Avez-vous déjà présenté une réaction allergique grave (œdème, difficulté respiratoire, choc anaphylactique) ?',
    'severeAllergicReaction',
  );
  cursor += drawTextBox(page, cursor, 'Quel type de réaction avez-vous présenté ?', answers.allergicReactionType, 30);
  cursor += 7;

  cursor = drawSectionHeading(page, cursor, '6. TRAITEMENTS ET MÉDICAMENTS');
  cursor += drawChoiceRow(page, cursor, 'Prenez-vous actuellement des médicaments ?', 'currentMedication');
  cursor += drawChoiceRow(page, cursor, 'Prenez-vous des anticoagulants ?', 'anticoagulants');
  cursor += drawChoiceRow(page, cursor, 'Prenez-vous des contraceptifs hormonaux ?', 'hormonalContraceptives');
  cursor += drawChoiceRow(page, cursor, 'Prenez-vous des vitamines, compléments ou produits naturels ?', 'supplements');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous récemment suivi un traitement médical ?', 'recentTreatment');
  cursor += drawTextBox(page, cursor, 'Précisez les noms, doses et durée des traitements :', answers.treatmentDetails, 30);
  cursor += 7;

  cursor = drawSectionHeading(page, cursor, '7. HABITUDES DE VIE');
  cursor += drawChoiceRow(
    page,
    cursor,
    `Fumez-vous ?${answers.smoking === 'Oui' ? ` Si oui, combien de cigarettes par jour ? ${answers.cigarettesPerDay || ''}` : ''}`,
    'smoking',
  );
  cursor += drawChoiceRow(page, cursor, 'Utilisez-vous une cigarette électronique ou de la nicotine ?', 'vaping');
  cursor += drawChoiceRow(page, cursor, "Consommez-vous de l'alcool ?", 'alcohol');
  cursor += drawChoiceRow(page, cursor, 'Pratiquez-vous une activité physique régulière ?', 'physicalActivity');
  cursor += 7;

  // SITUATION GYNECOLOGIQUE - Zidna el questions jdidin houni
  cursor = drawSectionHeading(page, cursor, '8. SITUATION GYNÉCOLOGIQUE');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous des enfants ?', 'hasChildren'); // Houni mchet
  if (answers.hasChildren === 'Oui') {
    cursor += drawTableRow(page, cursor, [{
      text: `Si oui, combien ? ${answers.childrenCount || ''}`,
      width: contentWidth,
    }]);
    
    drawTextAtTop(page, 'Antécédents obstétricaux (cocher les éléments concernés) :', margin, cursor + 2, 8, bold);
    cursor += 14;
    cursor += drawCheckboxGrid(page, cursor, accouchementOptions, accouchements, 3);
    
    cursor += drawTableRow(page, cursor, [{
      text: `Si vous avez eu une ou plusieurs césariennes, combien ? ${answers.cesarienneCount || ''}`,
      width: contentWidth,
    }]);
  }
  
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà subi une transfusion sanguine ?', 'transfusionGyneco'); // Jdida
  cursor += drawChoiceRow(page, cursor, "Avez-vous déjà présenté des complications lors d'une grossesse ou d'un accouchement ?", 'complicationsGrossesse');
  if (answers.complicationsGrossesse === 'Oui') {
    cursor += drawTextBox(page, cursor, 'Si oui, lesquelles ?', answers.complicationsGrossesseDetails, 30);
  }

  cursor += drawChoiceRow(page, cursor, 'Êtes-vous enceinte ou pensez-vous pouvoir l’être ?', 'pregnancy');
  cursor += drawChoiceRow(page, cursor, 'Allaitez-vous actuellement ?', 'breastfeeding');
  cursor += drawTableRow(page, cursor, [{
    text: `Date de vos dernières règles : ${answers.lastPeriod || ''}`,
    width: contentWidth,
  }]);
  cursor += drawChoiceRow(page, cursor, 'Avez-vous un projet de grossesse prochainement ?', 'pregnancyPlan');
  cursor += 7;

  cursor = drawSectionHeading(page, cursor, '9. INFORMATIONS COMPLÉMENTAIRES');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous récemment perdu ou pris beaucoup de poids ?', 'weightChange');
  cursor += drawChoiceRow(page, cursor, 'Avez-vous déjà subi une chirurgie bariatrique ?', 'bariatricSurgery');
  cursor += drawChoiceRow(page, cursor, 'Antécédents familiaux de thrombose ou de problèmes de coagulation ?', 'familyClotting');
  cursor += drawTextBox(
    page,
    cursor,
    "Autres informations à communiquer au chirurgien ou à l'anesthésiste :",
    answers.additionalInformation,
    30,
  );
  cursor += 7;

  cursor = drawSectionHeading(page, cursor, '10. CONFIRMATION');
  const certificationLines = wrapText(certification, contentWidth - 12, regular, 8);
  certificationLines.forEach((line, index) => {
    drawTextAtTop(page, line, margin + 2, cursor + index * 10, 8);
  });
  cursor += certificationLines.length * 10 + 5;
  cursor += drawTableRow(page, cursor, [
    { text: `Date : ${answers.confirmationDate || ''}`, width: contentWidth / 2 },
    { text: `Nom et prénom : ${answers.confirmationName || answers.fullName || ''}`, width: contentWidth / 2 },
  ]);
  cursor += 5;
  drawTextAtTop(page, 'Signature de la patiente :', margin, cursor, 8, bold);
  cursor += 12;
  const signature = await pdf.embedPng(signatureData);
  const signatureHeight = 48;
  page.drawImage(signature, {
    x: margin,
    y: pageSize[1] - cursor - signatureHeight,
    width: 145,
    height: signatureHeight,
  });
  page.drawLine({
    start: { x: margin, y: margin + 17 },
    end: { x: margin + contentWidth, y: margin + 17 },
    color: borderColor,
    thickness: 0.7,
  });
  const footer = wrapText(`Important : ${disclaimer}`, contentWidth, regular, 7);
  footer.forEach((line, index) => {
    drawTextAtTop(page, line, margin, pageSize[1] - margin - 14 + index * 9, 7);
  });

  return pdf.save();
}

export function MedicalFormPage() {
  const [step, setStep] = useState(0);
  const dateToday = new Date();
  const todayLocal = `${dateToday.getFullYear()}-${String(dateToday.getMonth() + 1).padStart(2, '0')}-${String(dateToday.getDate()).padStart(2, '0')}`;
  const [answers, setAnswers] = useState<Answers>(() => ({
    confirmationDate: todayLocal,
  }));
  const [conditions, setConditions] = useState<string[]>([]);
  const [allergies, setAllergies] = useState<string[]>([]);
  const [accouchements, setAccouchements] = useState<string[]>([]); // State jdid
  const [otherAllergy, setOtherAllergy] = useState('');
  const [signatureDrawn, setSignatureDrawn] = useState(false);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    document.title = 'Fiche médicale préopératoire | Perla Body Sculpt';
    document.documentElement.lang = 'fr';
    document.documentElement.dir = 'ltr';
    return () => {
      document.title = 'Perla Body Sculpt';
    };
  }, []);

  const updateAnswer = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setAnswers((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const updateChoice = (name: string, value: string) => {
    setAnswers((current) => ({ ...current, [name]: value }));
  };

  const toggleCondition = (condition: string) => {
    setConditions((current) =>
      current.includes(condition)
        ? current.filter((item) => item !== condition)
        : [...current, condition],
    );
  };

  const toggleAllergy = (allergy: string) => {
    setAllergies((current) =>
      current.includes(allergy)
        ? current.filter((item) => item !== allergy)
        : [...current, allergy],
    );
  };

  const toggleAccouchement = (accouchement: string) => {
    setAccouchements((current) =>
      current.includes(accouchement)
        ? current.filter((item) => item !== accouchement)
        : [...current, accouchement],
    );
  };

  const getCanvasPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  };

  const startDrawing = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#3D2E22';
    drawingRef.current = true;
  };

  const draw = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    const point = getCanvasPoint(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    setSignatureDrawn(true);
  };

  const stopDrawing = () => {
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureDrawn(false);
  };

  const handleSubmit = async () => {
    const canvas = canvasRef.current;
    const confirmationName = answers.confirmationName || answers.fullName;
    if (!answers.fullName?.trim() || !answers.birthDate) {
      setStep(0);
      setNotice('Veuillez compléter votre nom et votre date de naissance dans la première étape.');
      return;
    }
    if (!canvas || !consent || !signatureDrawn || !confirmationName || !answers.confirmationDate) return;
    setSubmitting(true);
    setNotice('');
    try {
      const finalAllergies = [...allergies];
      if (answers.hasAllergies === 'Oui' && allergies.includes('Autres') && otherAllergy.trim()) {
        const index = finalAllergies.indexOf('Autres');
        finalAllergies[index] = `Autres : ${otherAllergy.trim()}`;
      }

      const pdfBytes = await createQuestionnairePdf(
        answers, 
        conditions, 
        finalAllergies, 
        accouchements, // Pass the new state
        canvas.toDataURL('image/png')
      );
      const blob = new Blob([new Uint8Array(pdfBytes).buffer], { type: 'application/pdf' });
      const safeName = (answers.fullName || 'patiente')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
      const filename = `fiche-medicale-${safeName || 'patiente'}.pdf`;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      const pdfBase64 = btoa(binary);
      let emailSent = false;
      let deliveryNotConfigured = false;

      try {
        const response = await fetch('/api/send-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pdfBase64,
            name: answers.fullName,
            phone: answers.whatsapp || '',
            procedure: answers.procedure || '',
          }),
        });
        emailSent = response.ok;
        deliveryNotConfigured = response.status === 503;
      } catch {
        emailSent = false;
      }

      if (emailSent) {
        setNotice('Votre fiche a bien été envoyée par e-mail à la clinique.');
        return;
      }

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setNotice(
        deliveryNotConfigured
          ? "L'envoi par e-mail n'est pas encore configuré. Votre PDF a été téléchargé en secours ; transmettez-le à la clinique par un canal sécurisé."
          : "L'envoi par e-mail a échoué. Votre PDF a été téléchargé en secours ; transmettez-le à la clinique par un canal sécurisé.",
      );
    } catch (error) {
      console.error('Medical form submission failed', error);
      setNotice("La fiche n'a pas pu être préparée. Veuillez réessayer ou contacter la clinique.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step === 0 && (!answers.fullName?.trim() || !answers.birthDate)) {
      setNotice('Veuillez renseigner votre nom et votre date de naissance pour continuer.');
      return;
    }
    setNotice('');
    setStep((current) => Math.min(steps.length - 1, current + 1));
  };

  return (
    <main className="medical-page">
      <header className="medical-header">
        <a className="medical-back" href="/" aria-label="Retour au site Perla Body Sculpt">
          <ArrowLeft size={17} />
          <span>Retour au site</span>
        </a>
        <a className="medical-brand" href="/" aria-label="Perla Body Sculpt - accueil">
          <img src="/perla-logo-full.png" alt="Perla Body Sculpt" />
        </a>
        <span className="medical-confidential"><ShieldCheck size={16} /> Questionnaire confidentiel</span>
      </header>

      <section className="medical-intro">
        <p className="medical-eyebrow">Votre parcours, en toute sérénité</p>
        <h1>Fiche médicale <em>préopératoire</em></h1>
        <p>Ces informations aideront notre équipe médicale à préparer votre prise en charge.</p>
      </section>

      <section className="medical-card" aria-label="Questionnaire préopératoire">
        <div className="medical-progress">
          <div className="medical-progress-copy">
            <span>Étape {step + 1} sur {steps.length}</span>
            <span>{Math.round(((step + 1) / steps.length) * 100)} %</span>
          </div>
          <div className="medical-progress-track">
            <span style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
          </div>
          <nav className="medical-step-nav" aria-label="Étapes du formulaire">
            {steps.map((title, index) => (
              <button
                type="button"
                key={title}
                className={index === step ? 'is-current' : index < step ? 'is-complete' : ''}
                onClick={() => setStep(index)}
                aria-label={`Étape ${index + 1} : ${title}`}
                aria-current={index === step ? 'step' : undefined}
              >
                {index < step ? <Check size={14} /> : index + 1}
              </button>
            ))}
          </nav>
          <h2>{steps[step]}</h2>
        </div>

        <div className="medical-form-content">
          {step === 0 && (
            <div className="medical-fields-grid">
              <Field label="Nom et prénom" name="fullName" value={answers.fullName || ''} onChange={updateAnswer} required />
              <Field label="Date de naissance" name="birthDate" type="date" value={answers.birthDate || ''} onChange={updateAnswer} required />
              <Field label="Âge" name="age" type="number" value={answers.age || ''} onChange={updateAnswer} />
              <Field label="Pays de résidence" name="country" value={answers.country || ''} onChange={updateAnswer} />
              <Field label="Numéro WhatsApp" name="whatsapp" type="tel" value={answers.whatsapp || ''} onChange={updateAnswer} />
              <Field label="Taille (cm)" name="height" type="number" value={answers.height || ''} onChange={updateAnswer} />
              <Field label="Poids actuel (kg)" name="weight" type="number" value={answers.weight || ''} onChange={updateAnswer} />
              <YesNo label="Votre poids est-il stable ?" name="stableWeight" value={answers.stableWeight || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 1 && (
            <div className="medical-fields-grid">
              <Field label="Intervention souhaitée" name="procedure" value={answers.procedure || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà subi cette intervention ?" name="hadProcedure" value={answers.hadProcedure || ''} onChange={updateChoice} />
              <Field label="Date souhaitée" name="desiredDate" type="date" value={answers.desiredDate || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà consulté un chirurgien ?" name="consultedSurgeon" value={answers.consultedSurgeon || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 2 && (
            <div className="medical-fields-grid">
              <fieldset className="medical-field medical-field-wide">
                <legend>Antécédents médicaux (cochez les éléments concernés)</legend>
                <ToggleList options={conditionOptions} selected={conditions} onToggle={toggleCondition} />
              </fieldset>
              <YesNo label="Anémie / manque de fer ?" name="anemia" value={answers.anemia || ''} onChange={updateChoice} />
              <YesNo label="Coagulation, phlébite, thrombose ou embolie pulmonaire ?" name="clotting" value={answers.clotting || ''} onChange={updateChoice} />
              <YesNo label="Complications médicales importantes ?" name="medicalComplications" value={answers.medicalComplications || ''} onChange={updateChoice} />
              <TextAreaField label="Précisions sur les maladies et traitements" name="medicalDetails" value={answers.medicalDetails || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 3 && (
            <div className="medical-fields-grid">
              <TextAreaField label="Interventions antérieures et dates" name="previousOperations" value={answers.previousOperations || ''} onChange={updateAnswer} />
              <YesNo label="Avez-vous déjà eu une anesthésie générale ?" name="generalAnesthesia" value={answers.generalAnesthesia || ''} onChange={updateChoice} />
              <YesNo label="Complication liée à une anesthésie ?" name="anesthesiaComplications" value={answers.anesthesiaComplications || ''} onChange={updateChoice} />
              <YesNo label="Problèmes de cicatrisation ?" name="healingProblems" value={answers.healingProblems || ''} onChange={updateChoice} />
              <YesNo label="Transfusion sanguine ?" name="transfusion" value={answers.transfusion || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 4 && ( 
            <div className="medical-fields-grid">
              <YesNo 
                label="Présentez-vous des allergies ?" 
                name="hasAllergies" 
                value={answers.hasAllergies || ''} 
                onChange={updateChoice} 
              />

              {answers.hasAllergies === 'Oui' && (
                <>
                  <fieldset className="medical-field medical-field-wide">
                    <legend>Si oui, à quoi êtes-vous allergique ? (cochez les éléments concernés)</legend>
                    <ToggleList options={allergyOptions} selected={allergies} onToggle={toggleAllergy} />
                  </fieldset>
                  
                  {allergies.includes('Autres') && (
                    <Field 
                      label="Précisez l'autre allergie" 
                      name="otherAllergy" 
                      value={otherAllergy} 
                      onChange={(e) => setOtherAllergy(e.target.value)} 
                      placeholder="Saisissez votre allergie"
                    />
                  )}

                  <YesNo 
                    label="Avez-vous déjà présenté une réaction allergique grave (œdème, difficulté respiratoire, choc anaphylactique) ?" 
                    name="severeAllergicReaction" 
                    value={answers.severeAllergicReaction || ''} 
                    onChange={updateChoice} 
                  />

                  <TextAreaField 
                    label="Quel type de réaction avez-vous présenté ?" 
                    name="allergicReactionType" 
                    value={answers.allergicReactionType || ''} 
                    onChange={updateAnswer} 
                  />
                </>
              )}
            </div>
          )}

          {step === 5 && ( 
            <div className="medical-fields-grid">
              <YesNo label="Prenez-vous actuellement des médicaments ?" name="currentMedication" value={answers.currentMedication || ''} onChange={updateChoice} />
              <YesNo label="Prenez-vous des anticoagulants ?" name="anticoagulants" value={answers.anticoagulants || ''} onChange={updateChoice} />
              <YesNo label="Utilisez-vous des contraceptifs hormonaux ?" name="hormonalContraceptives" value={answers.hormonalContraceptives || ''} onChange={updateChoice} />
              <YesNo label="Prenez-vous des vitamines, compléments ou produits naturels ?" name="supplements" value={answers.supplements || ''} onChange={updateChoice} />
              <YesNo label="Avez-vous eu un traitement médical récent ?" name="recentTreatment" value={answers.recentTreatment || ''} onChange={updateChoice} />
              <TextAreaField label="Précisez les noms, doses et durée des traitements" name="treatmentDetails" value={answers.treatmentDetails || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 6 && (
            <div className="medical-fields-grid">
              <YesNo label="Fumez-vous ?" name="smoking" value={answers.smoking || ''} onChange={updateChoice} />
              {answers.smoking === 'Oui' && (
                <Field label="Nombre de cigarettes par jour" name="cigarettesPerDay" type="number" value={answers.cigarettesPerDay || ''} onChange={updateAnswer} />
              )}
              <YesNo label="Cigarette électronique / nicotine ?" name="vaping" value={answers.vaping || ''} onChange={updateChoice} />
              <YesNo label="Consommez-vous de l’alcool ?" name="alcohol" value={answers.alcohol || ''} onChange={updateChoice} />
              <YesNo label="Pratiquez-vous une activité physique régulière ?" name="physicalActivity" value={answers.physicalActivity || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 7 && (
            <div className="medical-fields-grid">
              
              {/* Houni baddalna el tartib w zidna el questions jdidin */}
              <YesNo label="Avez-vous des enfants ?" name="hasChildren" value={answers.hasChildren || ''} onChange={updateChoice} />
              
              {answers.hasChildren === 'Oui' && (
                <>
                  <Field label="Si oui, combien ?" name="childrenCount" type="number" value={answers.childrenCount || ''} onChange={updateAnswer} />
                  
                  <fieldset className="medical-field medical-field-wide">
                    <legend>Antécédents obstétricaux : Avez-vous accouché par voie basse ou par césarienne ?</legend>
                    <ToggleList options={accouchementOptions} selected={accouchements} onToggle={toggleAccouchement} />
                  </fieldset>

                  {accouchements.includes('Césarienne') && (
                    <Field label="Si vous avez eu une ou plusieurs césariennes, combien ?" name="cesarienneCount" type="number" value={answers.cesarienneCount || ''} onChange={updateAnswer} />
                  )}

                  <YesNo 
                    label="Avez-vous déjà présenté des complications lors d'une grossesse ou d'un accouchement ?" 
                    name="complicationsGrossesse" 
                    value={answers.complicationsGrossesse || ''} 
                    onChange={updateChoice} 
                  />
                  {answers.complicationsGrossesse === 'Oui' && (
                    <Field label="Si oui, lesquelles ?" name="complicationsGrossesseDetails" value={answers.complicationsGrossesseDetails || ''} onChange={updateAnswer} />
                  )}
                </>
              )}
              
              <YesNo label="Avez-vous déjà subi une transfusion sanguine ?" name="transfusionGyneco" value={answers.transfusionGyneco || ''} onChange={updateChoice} />
              
              <YesNo label="Êtes-vous enceinte ou existe-t-il une possibilité de grossesse ?" name="pregnancy" value={answers.pregnancy || ''} onChange={updateChoice} />
              <YesNo label="Allaitez-vous ?" name="breastfeeding" value={answers.breastfeeding || ''} onChange={updateChoice} />
              <Field label="Date des dernières règles" name="lastPeriod" type="date" value={answers.lastPeriod || ''} onChange={updateAnswer} />
              <YesNo label="Projet de grossesse prochainement ?" name="pregnancyPlan" value={answers.pregnancyPlan || ''} onChange={updateChoice} />
            </div>
          )}

          {step === 8 && (
            <div className="medical-fields-grid">
              <YesNo label="Perte ou prise de poids importante récente ?" name="weightChange" value={answers.weightChange || ''} onChange={updateChoice} />
              <YesNo label="Avez-vous eu une chirurgie bariatrique ?" name="bariatricSurgery" value={answers.bariatricSurgery || ''} onChange={updateChoice} />
              <YesNo label="Antécédents familiaux de thrombose ou de troubles de la coagulation ?" name="familyClotting" value={answers.familyClotting || ''} onChange={updateChoice} />
              <TextAreaField label="Autres informations à communiquer au chirurgien ou à l’anesthésiste" name="additionalInformation" value={answers.additionalInformation || ''} onChange={updateAnswer} />
            </div>
          )}

          {step === 9 && (
            <div className="medical-confirmation">
              <div className="medical-certification">
                <span className="medical-certification-label">Certification et autorisation</span>
                <p>{certification}</p>
                <label className="medical-consent">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                  <span>Je confirme et j’autorise la transmission des informations à l’équipe médicale.</span>
                </label>
              </div>
              <div className="medical-fields-grid">
                <Field label="Date" name="confirmationDate" type="date" value={answers.confirmationDate || ''} onChange={updateAnswer} required />
                <Field label="Nom et prénom" name="confirmationName" value={answers.confirmationName ?? answers.fullName ?? ''} onChange={updateAnswer} required />
              </div>
              <div className="medical-signature-wrap">
                <div className="medical-signature-heading">
                  <label htmlFor="patient-signature">Signature de la cliente <span className="medical-required">*</span></label>
                  <button type="button" className="medical-clear-signature" onClick={clearSignature}>
                    <Eraser size={15} /> Effacer
                  </button>
                </div>
                <canvas
                  id="patient-signature"
                  ref={canvasRef}
                  className="medical-signature-canvas"
                  width={720}
                  height={190}
                  aria-label="Zone de signature tactile"
                  onPointerDown={startDrawing}
                  onPointerMove={draw}
                  onPointerUp={stopDrawing}
                  onPointerCancel={stopDrawing}
                  onLostPointerCapture={stopDrawing}
                />
                <span className="medical-hint">Signez avec votre doigt ou votre souris dans le cadre.</span>
              </div>
              <p className="medical-disclaimer">{disclaimer}</p>
            </div>
          )}
        </div>

        <footer className="medical-form-footer">
          <button
            type="button"
            className="medical-button medical-button-secondary"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0 || submitting}
          >
            <ArrowLeft size={17} /> Précédent
          </button>
          {step < steps.length - 1 ? (
            <button type="button" className="medical-button medical-button-primary" onClick={handleNext}>
              Continuer <ArrowRight size={17} />
            </button>
          ) : (
            <button
              type="button"
              className="medical-button medical-button-primary"
              onClick={handleSubmit}
              disabled={!consent || !signatureDrawn || !answers.confirmationDate || !(answers.confirmationName || answers.fullName) || submitting}
            >
              {submitting ? 'Envoi en cours…' : 'Envoyer la fiche par e-mail'} <ArrowRight size={17} />
            </button>
          )}
        </footer>
        {notice && <p className="medical-notice" role="status">{notice}</p>}
      </section>
      <p className="medical-bottom-note">Vos réponses sont destinées à l’équipe médicale concernée pour l’étude de votre dossier.</p>
    </main>
  );
}