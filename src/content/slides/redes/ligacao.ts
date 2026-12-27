import {
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  table,
  fig,
  txt,
  line,
  box,
  arrow,
  at,
} from "./kit";

// Fixed slots keep positions aligned even when a check or an inserted bit is revealed.
function strip(
  y: number,
  labels: string[],
  highlights: number[] = [],
  color = "orange",
  left = 340,
  width = 1280,
) {
  const dx = width / labels.length;
  return labels
    .map((label, i) => {
      const x = left + i * dx;
      return (
        box(x, y - 48, dx, 96, highlights.includes(i) ? color : "blue") +
        txt(x + dx / 2, y, label, "ink", 46)
      );
    })
    .join("");
}
const label = (y: number, name: string) => txt(20, y, name, "ink", 42, "start");

export default [
  s(
    "De bits a tramas",
    [
      fig(
        473,
        "A camada de ligação acrescenta um cabeçalho e uma verificação ao pacote. A trama atravessa uma ligação.",
        box(433, 18, 800, 102),
        txt(833, 69, "Pacote da camada de rede"),
        at(
          1,
          arrow(833, 132, 833, 196),
          box(44, 207, 389, 102, "orange"),
          txt(239, 258, "Cabeçalho"),
          box(433, 207, 800, 102),
          txt(833, 258, "Dados"),
          box(1233, 207, 397, 102, "green"),
          txt(1432, 258, "Verificação"),
          line(44, 332, 44, 372),
          line(44, 372, 1630, 372),
          line(1630, 332, 1630, 372),
          txt(837, 425, "Trama da camada de ligação de dados"),
        ),
      ),
      row("Como encontra o recetor o princípio e o fim?", 2),
    ],
    [
      "Imagina que tiras uma fotografia e uma parte dela vai num pacote da camada de rede. Esse pacote pode ter uma viagem longa pela frente. Vamos olhar só para o primeiro troço, por exemplo, do teu computador até ao equipamento ao qual está ligado.",
      "A camada de ligação de dados constrói uma trama para esse troço. Nesta trama, à frente vão informações que dizem ao vizinho como a interpretar. Atrás vão bits que ajudam a descobrir se alguma coisa mudou pelo caminho. No meio ficou o pacote inteiro.",
      "Na ponta de lá, a camada física entrega uma sequência de bits. Os retângulos que desenhei não viajam com contornos. Temos de combinar uma maneira de encontrar as fronteiras. Chama-se a isso delimitação de tramas, ou framing.",
    ],
  ),
  s(
    "O risco de contar octetos",
    [
      row("O primeiro octeto indica quantos dados se seguem."),
      fig(
        363,
        "Se 03 se tornar 02, o recetor interpreta o último dado como uma nova contagem.",
        label(77, "Envio"),
        strip(77, ["03", "4A", "31", "05", "02", "42", "43"], [0, 4]),
        at(
          1,
          label(248, "Receção"),
          strip(248, ["02", "4A", "31", "05", "02", "42", "43"], [0, 3], "red"),
          txt(980, 332, "nova contagem", "red", 38, "start"),
          arrow(962, 345, 972, 302, "red", 3),
        ),
      ),
      row("Um erro na contagem deslocou a fronteira.", 1),
    ],
    [
      "Cada casa é um octeto, ou seja, um byte de oito bits. Os valores estão em hexadecimal. Neste formato inventado o campo de comprimento exclui o próprio campo. Lê o primeiro três, passa pelos três octetos seguintes e vais cair no dois. Depois do dois ainda tens dois octetos. Até aqui correu bem.",
      "Agora inverte um único bit do primeiro três, que passa a dois. Depois de ler quatro A e três um, o recetor considera a primeira trama terminada. Toma o zero cinco por uma nova contagem e espera cinco octetos. Perdemos a posição da trama seguinte, apesar de todos os octetos dessa trama terem chegado intactos.",
    ],
  ),
  s(
    "E se marcarmos as pontas?",
    [
      row("Uma bandeira, ou FLAG, é um padrão reservado."),
      eq("7E em hexadecimal = 01111110 em binário"),
      fig(
        305,
        "Uma bandeira dentro dos dados pode ser confundida com o fim da trama.",
        label(65, "Dados"),
        strip(65, ["41", "7E", "42"], [1], "red", 596, 768),
        at(
          1,
          label(231, "No fio?"),
          strip(231, ["7E", "41", "7E", "42", "7E"], [0, 4]),
        ),
      ),
      row("Transparência permite transportar qualquer conteúdo.", 1),
    ],
    [
      "Vamos reservar o octeto sete E para marcar as pontas. Escreve-o em binário, com quatro algarismos por cada dígito hexadecimal. Fica um zero, seis uns e outro zero. Agora alguém quer enviar uma fotografia e, por acaso, lá no meio aparece exatamente sete E. Podemos proibir essa fotografia?",
      "Se acrescentarmos só as duas bandeiras de fora, quem lê vai fechar a trama no meio dos dados. Queremos transparência, isto é, permitir que a aplicação use qualquer sequência sem ter de conhecer os nossos delimitadores. Vamos transformar o interior de forma reversível. Em inglês chama-se stuffing a este tipo de inserção. Há uma versão que trabalha bit a bit e outra que trabalha octeto a octeto.",
    ],
  ),
  s(
    "Bit stuffing",
    [
      row("Depois de cinco uns seguidos, insere um zero."),
      fig(
        374,
        "Nos dados 01111110, o zero inserido separa o quinto um do sexto.",
        label(75, "Dados"),
        strip(75, [..."01111110"], [], "orange", 340, 1120),
        at(
          1,
          label(258, "Interior"),
          strip(258, [..."011111010"], [6], "orange", 340, 1260),
          arrow(1250, 151, 1250, 201, "orange"),
          txt(1250, 344, "zero inserido", "orange", 38),
        ),
      ),
      row("As bandeiras ficam intactas.", 2),
    ],
    [
      "Escolhemos a versão bit a bit. Lê os dados pela ordem em que vão sair. Copia cada bit e conta quantos uns consecutivos já copiaste. Quando chegares ao quinto, faz uma pausa. Nem precisas de saber qual é o próximo bit dos dados.",
      "Escreve um zero extra e recomeça a contagem. Agora copia o sexto um e o zero final. Os dados originais ficaram todos lá, pela mesma ordem. Só gastaste uma posição a mais. Se o bit seguinte já fosse zero, iriam dois zeros seguidos.",
      "As bandeiras são acrescentadas por fora, sem esta operação. O recetor reconhece os limites pelos seis uns entre zeros. Dentro da trama retira o zero imediatamente a seguir a cada grupo de cinco uns.",
    ],
  ),
  q(
    "Que zeros podes apagar?",
    [
      row("Este é o interior recebido com bit stuffing."),
      fig(
        413,
        "Interior da trama no fio, da esquerda para a direita, 0111110011111010.",
        label(70, "No fio"),
        strip(70, [..."0111110011111010"]),
        at(
          1,
          label(211, "A retirar"),
          strip(211, [..."0111110011111010"], [6, 13], "red"),
        ),
        at(
          2,
          label(352, "Dados"),
          strip(352, [..."01111101111110"], [], "blue", 340, 1120),
        ),
      ),
      row("16 bits recebidos − 2 inseridos = 14 bits de dados", 2),
    ],
    [
      "Pega num papel e escreve a sequência sem os bits inseridos. As bandeiras já saíram. O caso interessante é o primeiro par de zeros. Tens de decidir se ficam os dois, se sai um ou se saem ambos.",
      "Conta cinco uns. O zero que vem imediatamente depois foi inserido. Risca-o e reinicia a contagem. O segundo zero é um dado e fica. Mais à direita voltam a aparecer cinco uns. Também aí tens de riscar o zero seguinte.",
      "Sobram catorze bits. No fim dos dados recuperados até aparece o padrão da bandeira. É perfeitamente válido. A procura das bandeiras já aconteceu sobre a sequência de dezasseis bits, antes de retirarmos os zeros.",
    ],
  ),
  s(
    "Uma operação que se desfaz",
    [
      row("OU exclusivo, ou XOR, dá 1 quando os bits diferem."),
      fig(
        435,
        "Aplicar duas vezes a máscara 20 recupera o valor original 7E.",
        label(68, "7E"),
        strip(68, [..."01111110"]),
        label(183, "XOR 20"),
        strip(183, [..."00100000"], [2]),
        at(
          1,
          line(340, 250, 1620, 250),
          label(326, "5E"),
          strip(326, [..."01011110"], [2], "green"),
        ),
      ),
      eq("5E XOR 20 = 7E", 2),
    ],
    [
      "Para perceberes a versão do laboratório falta uma ferramenta. O OU exclusivo, em inglês exclusive or, costuma escrever-se XOR. Compara os dois bits de cada coluna. Dois zeros dão zero, dois uns também dão zero. Um de cada dá um. Não há transportes de uma coluna para outra.",
      "O valor vinte em hexadecimal tem apenas um bit a um. Chamamos-lhe máscara porque escolhe a posição em que vamos mexer. Onde há zero copias o bit de cima. Onde há um trocas esse bit. Sete E passa a cinco E.",
      "Agora aplica a mesma máscara a cinco E. Vais inverter precisamente a posição que tinhas invertido antes. Recuperas sete E. Esta operação serve tanto para transformar um octeto como para desfazer a transformação.",
    ],
  ),
  s(
    "Byte stuffing no laboratório",
    [
      row("O octeto de escape, ESC, é 7D. A bandeira é 7E."),
      table(
        [
          ["Octeto no interior", "O que vai no fio"],
          ["7E", "7D 5E"],
          ["7D", "7D 5D"],
          ["Qualquer outro", "O próprio octeto"],
        ],
        [0, 1, 1, 1],
      ),
      fig(
        175,
        "Dois octetos especiais passam a quatro. Mantêm-se as duas bandeiras.",
        at(
          2,
          label(80, "Trama"),
          strip(
            80,
            ["7E", "41", "7D", "5E", "7D", "5D", "42", "7E"],
            [2, 3, 4, 5],
          ),
        ),
      ),
      row("Dados em hexadecimal 41 7E 7D 42", 2),
    ],
    [
      "No byte stuffing mais simples, o escape avisa que o octeto seguinte é literal. Uma bandeira nos dados passa a ESC FLAG e um escape a ESC ESC. O laboratório usa uma variante. Reservamos sete D como aviso. O aviso diz ao recetor que o próximo octeto foi transformado e tem de passar por XOR com vinte em hexadecimal.",
      "Para enviar sete E no interior escrevemos sete D seguido de cinco E. Mas agora também precisamos de proteger um sete D que faça parte dos dados. Escrevemos sete D seguido de cinco D. Percorre os originais uma única vez. Não voltes a transformar os avisos que acabaste de criar.",
      "Olha para este exemplo simplificado, só com dados e bandeiras. Quatro octetos de dados, duas inserções e duas bandeiras dão oito octetos no fio. As duas bandeiras ficam de fora da transformação.",
    ],
  ),
  q(
    "Que dados chegaram?",
    [
      row("Só bandeiras e dados. Usa a regra do laboratório."),
      fig(
        406,
        "Octetos no fio, em hexadecimal, 7E 5E 7D 5D 7D 5E 7E.",
        label(76, "No fio"),
        strip(76, ["7E", "5E", "7D", "5D", "7D", "5E", "7E"], [0, 6]),
        at(
          1,
          label(205, "Interior"),
          strip(205, ["5E", "7D 5D", "7D 5E"], [1, 2], "orange"),
        ),
        at(2, label(334, "Dados"), strip(334, ["5E", "7D", "7E"])),
      ),
      row("5E sem escape continua a ser 5E.", 2),
    ],
    [
      "Escreve em hexadecimal o que a aplicação recebe. Não existe cabeçalho neste exemplo. Tenta decidir se o cinco E logo depois da bandeira tem o mesmo significado que o cinco E imediatamente antes da bandeira final.",
      "Tiramos os delimitadores e percorremos o interior. O primeiro cinco E está sozinho. A seguir encontramos um escape, portanto consumimos o par sete D cinco D. O segundo escape também forma um par com o octeto seguinte.",
      "O primeiro valor passa sem alterações. Cinco D com a máscara vinte dá sete D. Cinco E com a mesma máscara dá sete E. Entregamos três octetos. Repara que o sete D recuperado já é um dado. Se o interpretasses outra vez como escape, perderias informação.",
    ],
  ),

  s(
    "Quando a paridade falha",
    [
      row("Paridade par exige um total par de uns."),
      fig(
        420,
        "Um bit de paridade torna o total par. Duas inversões mantêm a paridade.",
        label(70, "Envio"),
        strip(70, [..."10111"], [4], "green", 340, 836),
        txt(1400, 70, "4 uns", "green"),
        at(
          1,
          label(210, "Um erro"),
          strip(210, [..."10011"], [2], "red", 340, 836),
          txt(1400, 210, "3 uns", "red"),
        ),
        at(
          2,
          label(350, "Dois erros"),
          strip(350, [..."11011"], [1, 2], "red", 340, 836),
          txt(1400, 350, "4 uns", "green"),
        ),
      ),
      row("Deteta qualquer número ímpar de inversões.", 2),
    ],
    [
      "Já conseguimos separar as tramas. Agora vamos descobrir se os dados mudaram. Uma forma de o fazer é juntar informação que o recetor consegue calcular sozinho. É redundância. Nos primeiros quatro bits conto três uns. Para obter paridade par acrescento um. Na variante de paridade ímpar teria acrescentado zero.",
      "Inverte o terceiro bit durante a viagem. O recetor conta três uns e sabe que algo correu mal. Não sabe qual era o bit errado. Até podia ter sido o próprio bit de paridade.",
      "Agora inverte também o segundo bit. Voltámos a ter quatro uns, mas os dados mudaram. Cada inversão alterna entre par e ímpar. Assim detetamos todos os números ímpares de inversões e deixamos passar todos os pares.",
    ],
  ),
  s(
    "Duas verificações independentes",
    [
      fig(
        207,
        "Formato de uma trama de informação do laboratório antes da inserção de escapes.",
        strip(
          73,
          ["7E", "A", "C", "BCC1", "Dados", "BCC2", "7E"],
          [3, 5],
          "green",
          21,
          1638,
        ),
        line(258, 145, 952, 145, "orange"),
        line(962, 145, 1420, 145, "blue"),
        txt(605, 181, "cabeçalho", "orange", 38),
        txt(1191, 181, "corpo", "blue", 38),
      ),
      row("A é o endereço. C é o controlo."),
      eq("BCC1 = A XOR C", 1),
      eq("BCC2 = XOR de todos os octetos de dados", 2),
      row("Calcular → inserir escapes → transmitir", 2),
    ],
    [
      "Agora sim, esta é a trama de informação do laboratório. A significa endereço e C significa controlo. Cada BCC, de block check character, é um octeto de verificação. Há um para o cabeçalho e outro para os dados. O retângulo dos dados pode conter muitos octetos.",
      "Alinha o endereço e o controlo um por baixo do outro e faz XOR. Obténs o primeiro BCC. Se incluíres também esse resultado na conta, cada coluna terá um número par de uns e o XOR total dará zero.",
      "Faz o mesmo com os dados para o segundo BCC. Não entram nem as bandeiras nem o primeiro BCC. Só depois de calcular ambos inserimos os escapes no interior. Quem recebe desfaz primeiro os escapes e verifica cada parte separadamente.",
    ],
  ),
  q(
    "O próprio BCC precisa de escape?",
    [
      row("Escreve a trama com A = 03, C = 00 e dados 7D 03."),
      eq("BCC1 = 03 XOR 00 = 03", 1),
      eq("BCC2 = 7D XOR 03 = 7E", 2),
      fig(
        226,
        "Trama de informação com os dados e a verificação assinalados.",
        at(
          3,
          strip(
            65,
            ["7E", "03", "00", "03", "7D", "5D", "03", "7D", "5E", "7E"],
            [4, 5, 7, 8],
            "orange",
            40,
            1600,
          ),
          line(687, 134, 1153, 134),
          line(1167, 134, 1473, 134),
          txt(920, 185, "dados"),
          txt(1320, 185, "BCC2"),
        ),
      ),
      row("8 octetos originais + 2 inserções = 10 octetos", 3),
    ],
    [
      "Constrói a trama de informação desde a bandeira inicial até à final. Todos os números já estão em hexadecimal. Escreve primeiro uma linha com os campos originais. Só depois escreve o que enviarias na porta série.",
      "Começamos pelo cabeçalho. O XOR de qualquer coisa com zero mantém o valor. Portanto depois de zero três e zero zero aparece outro zero três.",
      "Nos dados, sete D acaba em um um zero um. Fazer XOR com zero três troca os dois últimos bits. Ficamos com um um um zero, que é E. O resultado sete E coincide com a bandeira.",
      "O sete D dos dados ocupa duas posições e o sete E da verificação também. Só os sete E das pontas ficam literais. Ao desfazer as duas substituições recuperamos os oito octetos originais.",
    ],
  ),
  s(
    "Um erro ou uma rajada?",
    [
      fig(
        414,
        "Três inversões entre as posições 3 e 8 constituem uma rajada de comprimento 6.",
        label(73, "Envio"),
        strip(73, [..."0101110010"]),
        label(211, "Receção"),
        strip(211, [..."0111010110"], [2, 4, 7], "red"),
        at(
          1,
          line(596, 280, 596, 322),
          line(596, 322, 1364, 322),
          line(1364, 280, 1364, 322),
          txt(980, 372, "6 posições, 3 inversões"),
        ),
      ),
      row("Uma rajada vai do primeiro erro ao último, inclusive.", 1),
      row("Erros independentes não se influenciam.", 2),
    ],
    [
      "Compara estas duas linhas. O primeiro bit alterado está na posição três. O seguinte está na cinco. O último está na oito. Se a causa foi uma interferência curta, pode ter perturbado esse troço inteiro sem inverter todos os bits que lá estavam.",
      "Para medir uma rajada contamos desde o primeiro erro até ao último, incluindo as duas pontas. Oito menos três mais um dá seis. Há três bits errados e uma rajada de comprimento seis. As duas medidas respondem a perguntas diferentes.",
      "Se os erros forem independentes, saber que o bit anterior falhou não muda a probabilidade de o seguinte falhar. Vamos adotar essa hipótese para fazer contas. Uma perturbação que afeta vários instantes seguidos pode invalidá-la.",
    ],
  ),
  pausa(
    "Quanto tempo no fio?",
    [
      row(
        "Laboratório 1 · A = 03, C = 00, dados 41 7E 41. Usa o formato da figura e byte stuffing. A 8 Mbit/s, quanto demora a emitir a trama completa? Conta 8 bits por octeto.",
      ),
      fig(
        167,
        "Duas bandeiras delimitam os três octetos de cabeçalho, os dados e o BCC2.",
        ...["7E", "A", "C", "BCC1", "Dados", "BCC2", "7E"].map(
          (t, i) =>
            box(
              10 + i * 238,
              36,
              232,
              95,
              i === 0 || i === 6 ? "muted" : "blue",
            ) + txt(126 + i * 238, 83, t),
        ),
      ),
      row("BCC1 = 03 · BCC2 = 41 XOR 7E XOR 41 = 7E", 1),
      row("7E   03   00   03   41   7D 5E   41   7D 5E   7E", 2),
      eq("11 × 8 / (8 × 10⁶) s = 11 µs", 3),
    ],
    [
      "Este é para papel. Escreve a sequência completa de octetos em hexadecimal e só depois calcula o tempo. Contamos as duas bandeiras e ignoramos quaisquer bits adicionais da porta série. Se achares que basta contar as casas do desenho, confirma o que representa cada casa.",
      "Zero não altera o resultado do primeiro XOR. No segundo, os dois quarenta e um anulam-se. O campo de verificação dos dados vale sete E. Até aqui temos nove octetos, ainda antes de preparar a transmissão.",
      "Há dois sete E no interior. Cada um passa a sete D, cinco E. As duas bandeiras exteriores continuam iguais. Sublinha os dois pares novos e conta os onze octetos.",
      "Um milhão de octetos por segundo significa um octeto por microssegundo. Logo, onze microssegundos. Dez indicaria que te esqueceste de um dos escapes, muitas vezes o da verificação.",
    ],
  ),
  s(
    "Quando é que se multiplica?",
    [
      row(
        "Cada bit chega certo com probabilidade 0,9. O que acontece a dois bits independentes?",
      ),
      fig(
        366,
        "Cem pares equiprováveis. Nove linhas e nove colunas, em dez, representam acertos.",
        ...Array.from({ length: 100 }, (_, i) => {
          const square = box(
            196 + (i % 10) * 35,
            11 + Math.floor(i / 10) * 35,
            29,
            29,
            i % 10 === 9 ? "red" : "blue",
          );
          return i >= 90 && i < 99 ? at("0-0", square) : square;
        }),
        at(
          1,
          ...Array.from({ length: 9 }, (_, i) =>
            box(196 + i * 35, 326, 29, 29, "red"),
          ),
        ),
        txt(1070, 80, "1.º certo   ·   9 em 10", "blue", 54),
        at(1, txt(1070, 179, "Ambos certos   ·   81 em 100", "blue", 54)),
        at(2, txt(1070, 285, "Algum erro   ·   19 em 100", "red", 54)),
      ),
      eq("0,9 × 0,9 = 0,81", 1),
      row("Pelo menos um erro · 1 − 0,81 = 0,19 = 19 %", 2),
    ],
    [
      "Uma probabilidade vai de zero, impossível, até um, certo. Zero vírgula nove corresponde a noventa por cento. Imagina dois sorteios independentes entre dez números igualmente prováveis. Só o último número de cada sorteio significa erro. Cada quadradinho é uma possibilidade para o par. A coluna da direita representa erro no primeiro bit.",
      "Nas nove colunas em que o primeiro bit chegou bem, a última linha ainda corresponde a erro no segundo. Serem independentes quer dizer que o primeiro resultado não muda as probabilidades do segundo. Sobram nove vezes nove quadrados azuis. Para os dois acertarem multiplicámos as probabilidades.",
      "O resto da grelha representa pelo menos uma falha. Há dezanove quadrados, porque o canto de baixo à direita conta uma única vez. É mais fácil tirar os oitenta e um aos cem do que contar os dois lados sem repetir o canto.",
    ],
  ),
  s(
    "Do erro de bit ao erro de trama",
    [
      row("BER é a fração de bits errados. Chamemos-lhe p."),
      row("FER é a fração de tramas com pelo menos um erro."),
      fig(
        180,
        "Quatro bits independentes têm quatro fatores de sucesso.",
        at(
          1,
          ...Array.from(
            { length: 4 },
            (_, i) =>
              box(58 + i * 410, 30, 320, 111, "green") +
              txt(218 + i * 410, 85, "1 − p") +
              (i < 3 ? txt(422 + i * 410, 85, "×") : ""),
          ),
        ),
      ),
      eq("Probabilidade de n bits certos = (1 − p)ⁿ", 1),
      eq("FER = 1 − (1 − p)ⁿ", 2),
    ],
    [
      "BER vem de bit error ratio e FER de frame error ratio. Num modelo em que todos os bits têm a mesma probabilidade de erro, usamos p para essa probabilidade. A pergunta agora é outra. Qual é a probabilidade de pelo menos um erro numa trama de n bits?",
      "É mais fácil calcular o contrário. Se um bit falha com probabilidade p, acerta com probabilidade um menos p. Para que todos acertem, com erros independentes, multiplicamos as probabilidades. Na figura há quatro fatores iguais. Com n bits elevamos a n.",
      "Ou a trama está toda certa ou contém algum erro. As duas probabilidades somam um. Tira a primeira a um para obter a FER. Uma trama com dez bits errados conta uma única vez. E se a trama for dez vezes maior? Para chegar intacta, todos os dez blocos têm de chegar intactos. Eleva a probabilidade de sucesso de um bloco à décima potência e subtrai o resultado a um.",
    ],
  ),
  q(
    "Quatrocentos bytes em risco",
    [
      row("Trama completa de 400 bytes. BER = 10⁻⁴."),
      row("Erros independentes. Calcula a FER."),
      eq("n = 400 × 8 = 3 200 bits", 1),
      eq("1 − p = 0,9999", 1),
      eq("FER = 1 − 0,9999³²⁰⁰ ≈ 27,39 %", 2),
      row("3 200 × 0,0001 = 0,32 erros em média por trama.", 3),
    ],
    [
      "É só um bit errado em dez mil, em média. Será que quase todas as tramas chegam intactas? Faz uma estimativa e depois calcula a percentagem. Há duas armadilhas aqui, uma de unidades e outra sobre o que estás a contar.",
      "A probabilidade é por bit. Converte os quatrocentos bytes em três mil e duzentos bits. Dez elevado a menos quatro é uma décima de milésima, logo cada bit acerta com probabilidade zero vírgula nove nove nove nove.",
      "Eleva essa probabilidade a três mil e duzentos. Cerca de setenta e dois vírgula sessenta e um por cento passam intactas. O resto dá uma FER de vinte e sete vírgula trinta e nove por cento. Se te derem a FER e pedirem a BER, faz o caminho inverso. Calcula um menos a FER, eleva a um sobre três mil e duzentos e subtrai o resultado a um.",
      "Multiplicar o comprimento pela BER dá o número médio de erros. Como uma trama pode acumular vários, trinta e dois por cento seria uma estimativa demasiado alta.",
    ],
  ),
  q(
    "E se pedir exatamente um erro?",
    [
      row("Quatro bits independentes. Cada um falha 10 % das vezes."),
      fig(
        242,
        "Quatro posições possíveis para uma única inversão.",
        at(
          1,
          ...Array.from({ length: 4 }, (_, i) =>
            strip(
              80,
              Array.from({ length: 4 }, (_, j) => (j === i ? "×" : "✓")),
              [i],
              "red",
              16 + i * 419,
              381,
            ),
          ),
          txt(840, 192, "Cada caso tem probabilidade 0,1 × 0,9³"),
        ),
      ),
      eq("4 × 0,1 × 0,9³ = 0,2916 = 29,16 %", 2),
      eq("Pelo menos um → 1 − 0,9⁴ = 34,39 %", 3),
    ],
    [
      "Vamos reduzir a trama para conseguires desenhar todos os casos. Em quatro bits, com dez por cento de probabilidade de erro por bit, qual é a probabilidade de haver exatamente um erro? Repara na palavra exatamente antes de escolheres a fórmula.",
      "Pode falhar o primeiro e acertarem os outros três. Multiplica uma vez zero vírgula um e três vezes zero vírgula nove. Também pode ser só o segundo, só o terceiro ou só o quarto. Cada desenho tem o mesmo peso.",
      "Os quatro casos excluem-se mutuamente. Não podes ter só o primeiro errado e, ao mesmo tempo, só o segundo errado. Somamos os quatro valores iguais e obtemos vinte e nove vírgula dezasseis por cento.",
      "A FER inclui ainda os casos com dois, três ou quatro erros. Por isso dá um valor maior.",
    ],
  ),
  s(
    "Escolher as posições dos erros",
    [
      row("Dois erros em quatro bits. A ordem da escolha não conta."),
      fig(
        298,
        "As seis escolhas de duas posições distintas entre quatro bits.",
        ...[
          [0, 1],
          [0, 2],
          [0, 3],
          [1, 2],
          [1, 3],
          [2, 3],
        ].map((pair, i) =>
          strip(
            68 + 150 * Math.floor(i / 3),
            [1, 2, 3, 4].map(String),
            pair,
            "red",
            35 + 560 * (i % 3),
            490,
          ),
        ),
      ),
      eq("C(4, 2) = (4 × 3) / 2 = 6", 1),
      eq("P(i erros) = C(n, i) × pⁱ × (1 − p)ⁿ⁻ⁱ", 2),
    ],
    [
      "Se eu te pedir dois erros, a parte nova é contar as maneiras de escolher duas casas. Aqui estão as posições numeradas de um a quatro. A cor assinala as que falharam em cada cenário.",
      "Tenho quatro opções para a primeira e três para a segunda. Mas escolher a primeira e a terceira dá o mesmo desenho que escolher a terceira e a primeira. Divido por dois. A este número chamamos combinações de quatro elementos dois a dois. Costuma aparecer na calculadora como nCr.",
      "Para exatamente i erros em n bits independentes, P significa probabilidade. Multiplica as combinações por i fatores de erro e pelos restantes fatores de acerto. Com os dez por cento de há pouco, dois erros dão seis vezes zero vírgula zero um vezes zero vírgula oitenta e um, ou quatro vírgula oitenta e seis por cento.",
    ],
  ),

  s(
    "Qual era a palavra enviada?",
    [
      row("O código só permite 000 e 111. Chegou 010."),
      fig(
        261,
        "010 difere de 000 numa posição e de 111 em duas.",
        strip(70, [..."000"], [], "blue", 50, 390),
        strip(70, [..."010"], [1], "orange", 645, 390),
        strip(70, [..."111"], [], "blue", 1240, 390),
        at(
          1,
          arrow(624, 70, 464, 70),
          arrow(1055, 70, 1215, 70),
          txt(367, 197, "1 diferença", "green"),
          txt(1319, 197, "2 diferenças", "red"),
        ),
      ),
      row("Distância mínima d = 3 entre palavras válidas.", 1),
      row(
        "Deteta até d − 1 erros. Corrige até metade de d − 1, arredondando para baixo.",
        2,
      ),
    ],
    [
      "Vamos gastar três bits para representar um só. Para enviar zero repetimos zero três vezes, para enviar um fazemos o mesmo com um. Cada sequência permitida chama-se palavra do código. Recebeste zero um zero. Sabes que houve erro. Se no máximo um bit mudou, consegues descobrir o original?",
      "Conta as posições em que duas palavras diferem. É a distância de Hamming. A recebida está a uma troca de zero zero zero e a duas de um um um. Com a nossa hipótese só a primeira serve. Entre as duas válidas a distância é três.",
      "Em geral, d é a menor distância entre duas palavras válidas distintas. Com menos de d trocas detetas o erro se testares validade. Para corrigir sem ambiguidade tens de ficar mais perto da original. Aqui corriges uma troca. Com duas, a regra da mais próxima pode escolher mal. Corrigir no recetor sem pedir uma nova cópia chama-se FEC, de forward error correction.",
    ],
  ),
  q(
    "Onde se cruzam os erros?",
    [
      row("Paridade par por linha e coluna. Só um bit mudou."),
      fig(
        500,
        "As linhas da matriz recebida são 1100, 1110, 0110 e 0000.",
        ...["1100", "1110", "0110", "0000"].map((bits, i) =>
          strip(
            58 + i * 115,
            [...bits],
            i === 3 ? [0, 1, 2, 3] : [3],
            "green",
            72,
            736,
          ),
        ),
        at(
          1,
          box(69, 121, 742, 105, "red"),
          box(262, 5, 172, 451, "red"),
          txt(894, 117, "Linha 2 e coluna 2", "red", 47, "start"),
          txt(894, 198, "O 1 central volta a 0.", "ink", 47, "start"),
        ),
        at(
          2,
          txt(894, 323, "Quatro cantos trocados", "ink", 45, "start"),
          txt(894, 389, "podem passar despercebidos.", "ink", 45, "start"),
          ...[0, 2].flatMap((i) =>
            [0, 2].map((j) =>
              box(119 + j * 184, 18 + i * 115, 90, 80, "orange"),
            ),
          ),
        ),
      ),
      row("A última linha e a última coluna guardam a paridade."),
    ],
    [
      "Até aqui verificámos colunas com o BCC. Agora juntamos também uma verificação por linha, incluindo o canto que completa as paridades. Encontra a linha e a coluna com um número ímpar de uns. Qual é a casa que tens de corrigir?",
      "A única linha com três uns é a segunda. A única coluna com três uns também é a segunda. Se só houve uma inversão, é no cruzamento. Trocando esse um por zero, todos os totais voltam a ser pares.",
      "Imagina agora a grelha já corrigida. Inverte os quatro cantos assinalados a laranja. Cada linha e cada coluna atingida sofre duas trocas. Tudo continua par. Aliás, quatro é o mínimo para isto acontecer. Uma troca obriga a outra na linha e na coluna, depois falta fechar o retângulo.",
    ],
  ),
  escolha(
    "Dois blocos de quatro bits",
    "Em cada bit há 10 % de probabilidade de erro, independentemente dos restantes. Recebes dois blocos de quatro bits. Qual é a probabilidade de haver exatamente um erro em cada bloco?",
    ["8,50 %", "11,83 %", "14,88 %", "29,16 %"],
    "A",
    "Num bloco · 4 × 0,1 × 0,9³ = 0,2916.",
    [
      "Os dois blocos juntos têm oito bits. A condição é haver precisamente um bit errado em cada um dos blocos. Tenta decidir que padrões contam antes de pegares na calculadora. Guarda todas as casas até ao fim.",
      "Num só bloco, escolho uma das quatro posições para o erro e exijo que as outras três estejam certas. A probabilidade é zero vírgula dois nove um seis. Essa é uma das alternativas, mas só resolve metade da pergunta.",
      "Como os blocos são independentes, elevo o resultado ao quadrado. Dá cerca de oito vírgula cinco por cento. Se contasses dois erros em oito bits, aceitavas também os casos em que os dois erros caem no mesmo bloco. Isso explica a opção C. A B admite vários erros em cada bloco.",
    ],
  ),
  s(
    "Um resto como verificação",
    [
      row("CRC significa verificação de redundância cíclica."),
      fig(
        237,
        "Os bits 1011 são os coeficientes do polinómio x ao cubo mais x mais um.",
        ...["x³", "x²", "x", "1"].map((v, i) => txt(395 + 300 * i, 43, v)),
        strip(155, [..."1011"], [1], "orange", 245, 1200),
      ),
      eq("Gerador G(x) = x³ + x + 1", 1),
      row("Grau r = 3. Reservamos três bits para o resto.", 2),
    ],
    [
      "Outra maneira de testar os dados é exigir que o bloco enviado dê resto zero numa divisão combinada entre as duas pontas. É a ideia do CRC, do inglês cyclic redundancy check. Precisamos de escolher um divisor, o gerador. Aqui escolhi um zero um um.",
      "Lê da direita para a esquerda. As casas representam um, x, x ao quadrado, x ao cubo. O bit diz se incluímos esse termo na soma. O zero exclui o quadrado. Obtemos um polinómio, que é esta soma de potências. A letra x só marca posições, não precisamos de lhe dar um valor.",
      "O maior expoente com bit um é o grau r. O gerador ocupa quatro posições mas tem grau três. Um resto tem grau inferior ao divisor, portanto cabe em três posições.",
    ],
  ),
  s(
    "Dividir sem pedir emprestado",
    [
      row("Mensagem 1001. Gerador 1011. Junta três zeros."),
      fig(
        461,
        "Duas operações XOR alinhadas ao primeiro um deixam o resto 110.",
        label(58, "Início"),
        strip(58, [..."1001000"], [4, 5, 6], "green"),
        at(1, label(174, "XOR 1011"), strip(174, [..."0010000"], [0, 1, 2, 3])),
        at(
          2,
          label(290, "XOR 1011"),
          strip(290, [..."0000110"], [2, 3, 4, 5]),
          txt(1250, 402, "resto = 110", "green", 49),
        ),
      ),
      eq("Enviamos 1001 110", 3),
    ],
    [
      "Vamos fazer a divisão com bits. Trabalhamos módulo dois. Quer dizer que um mais um dá zero e que subtrair dá exatamente o mesmo que fazer XOR. Não há transportes nem empréstimos. Acrescenta três zeros à mensagem para reservar o lugar do resto.",
      "Alinha o primeiro um do gerador com o primeiro um da linha. Faz XOR das quatro casas marcadas. Um zero zero um com um zero um um dá zero zero um zero. Copia o resto da linha sem alterações. A figura mostra o resultado de cada operação.",
      "Agora o primeiro um está na terceira casa. Alinha aí o gerador. Um zero zero zero com um zero um um dá zero zero um um. Já só restam uns nas três últimas casas, por isso paramos.",
      "Substitui os zeros reservados pelo resto. Enviamos os quatro bits originais seguidos de um um zero. Ao dividir esta nova palavra o resto cancela-se consigo próprio.",
    ],
  ),
  q(
    "Qual é a palavra no fio?",
    [
      row("CRC com gerador 1011. Os dados são 1100."),
      row("Calcula os três bits de verificação, incluindo zeros."),
      table(
        [
          ["Antes", "XOR alinhado", "Depois"],
          ["1100000", "1011000", "0111000"],
          ["0111000", "0101100", "0010100"],
          ["0010100", "0010110", "0000010"],
        ],
        [1, 1, 2, 3],
      ),
      eq("Resto 010  ⇒  palavra 1100010", 3),
    ],
    [
      "É a tua vez de fazer a divisão. Usa o mesmo gerador da conta anterior, mas muda a mensagem para um um zero zero. Tenta escrever o bloco completo que sai no fio. Confere o comprimento antes de comparares o resultado.",
      "Acrescentamos três zeros. O gerador começa na primeira casa. Na coluna do meio completei o alinhamento com zeros para veres exatamente quais as posições que mudam. Fica zero um um um zero zero zero.",
      "O primeiro um passou para a segunda casa. Desloca o gerador uma posição para a direita e faz XOR. Repara que, apesar de os zeros da esquerda já não interessarem, mantive as sete casas.",
      "Falta uma operação a começar na terceira casa. Sobra zero um zero. Preserva o zero inicial do resto. Quatro bits de informação e três de verificação dão sete bits no fio.",
    ],
  ),
  s(
    "O que prova um resto zero?",
    [
      row("No recetor divide a palavra inteira pelo mesmo gerador."),
      table(
        [
          ["Palavra recebida", "Resto", "Decisão"],
          ["1100010", "000", "Passa"],
          ["1100011", "001", "Erro detetado"],
          ["1101001", "000", "Passa com erro"],
        ],
        [0, 0, 1, 2],
      ),
      eq("1100010 XOR 0001011 = 1101001", 2),
      row("O próprio gerador é um erro invisível.", 2),
    ],
    [
      "No recetor não abras outro espaço de três zeros. Divide diretamente o que chegou, incluindo a verificação. Usamos a versão simples do CRC que acabámos de construir. Se recebermos a palavra que enviámos, o resto é zero e deixamos passar.",
      "Agora imagina que só muda o último bit. As mesmas operações de cima deixam um na última posição. Este resto diferente de zero prova que houve erro. Não nos diz, em geral, que bits devemos corrigir.",
      "Experimenta inverter as posições onde o próprio gerador tem uns, alinhado à direita. Como o gerador se divide por ele mesmo com resto zero, este padrão passa despercebido. O mesmo vale para qualquer múltiplo do gerador nesta aritmética. O CRC muda o que detetamos. Mantendo o comprimento e a BER, a probabilidade de a trama se estragar é a mesma.",
    ],
  ),
  q(
    "Que rajadas apanha o CRC?",
    [
      row("Gerador 1011, de grau 3. Qual pode escapar?"),
      fig(
        304,
        "O padrão de erro A é 0101000. O padrão B é 0010110.",
        label(70, "Caso A"),
        strip(70, [..."0101000"], [1, 3], "red"),
        label(214, "Caso B"),
        strip(214, [..."0010110"], [2, 4, 5], "red"),
      ),
      row("A cobre 3 posições. A deteção é garantida.", 1),
      row("B cobre 4 e é o gerador deslocado. Escapa.", 2),
    ],
    [
      "Nestes padrões, um indica uma inversão e zero um bit intacto. Mede cada rajada. Qual passa pelo teste sem deixar resto?",
      "No primeiro caso temos dois erros separados por uma posição, uma rajada de comprimento três. Um gerador de grau r com termo constante um deteta qualquer rajada de comprimento até r. Ignorando os zeros das pontas, este padrão é mais curto que o gerador. Os zeros à direita não o tornam divisível porque o gerador termina em um.",
      "No segundo caso aparece o próprio gerador seguido de um zero. Deslocá-lo continua a dar um múltiplo. Escapa mesmo com três inversões. Para garantir a deteção de qualquer número ímpar de inversões precisávamos de um gerador com o fator x mais um. Para testar esse fator, substitui x por um e soma módulo dois. O fator existe se a soma der zero. O nosso gerador tem três uns. A soma dá um, logo o fator não está lá.",
    ],
  ),
];
