import {
  opcoes,
  escolha,
  s,
  q,
  row,
  eq,
  fig,
  box,
  txt,
  line,
  arrow,
  at,
  table,
  dot,
} from "./kit";

const clientServer = (h: number, ...events: string[]) =>
  fig(
    h,
    "Ligação de controlo e ligação de dados no FTP passivo.",
    txt(215, 51, "Cliente"),
    txt(1465, 51, "Servidor"),
    ...[215, 1465].map((x) => line(x, 112, x, h - 5, "muted", 4)),
    ...events,
  );
const event = (
  step: number,
  y: number,
  title: string,
  reply = false,
  data = false,
) => {
  const color = data ? "orange" : reply ? "green" : "blue";
  return at(
    step,
    txt(840, y - 37, title, color, 45),
    arrow(reply ? 1465 : 215, y, reply ? 215 : 1465, y + 22, color, 5),
  );
};

export default [
  s(
    "O correio espera por ti",
    [
      row("A Inês desligou o telemóvel. Podes enviar-lhe um email?"),
      fig(
        440,
        "Da aplicação de envio ao servidor de destino, onde a mensagem espera até ser lida.",
        ...["Tu", "Servidor A", "Servidor B", "Inês"].map(
          (n, i) =>
            txt(120 + 480 * i, 85, n) + dot(120 + 480 * i, 205, 36, "ink"),
        ),
        at(
          1,
          arrow(180, 205, 540, 205, "blue", 7),
          arrow(660, 205, 1020, 205, "blue", 7),
          txt(360, 285, "submissão", "blue"),
          txt(840, 285, "SMTP", "blue"),
          box(927, 338, 306, 81, "green"),
          txt(1080, 379, "caixa postal", "green", 42),
        ),
        at(
          2,
          arrow(1500, 177, 1140, 177, "orange", 6),
          arrow(1140, 235, 1500, 235, "green", 6),
          txt(1320, 285, "leitura", "orange"),
        ),
      ),
      eq("Enviar e consultar são operações diferentes.", 2),
    ],
    [
      "Em vez de lhe mandar um link pela conversa, vou enviar um email à Inês. Ela está sem bateria. Preciso de esperar que ligue o telemóvel? A resposta obriga-nos a acrescentar dois intervenientes ao desenho.",
      "Entrego a mensagem ao meu serviço de correio. O servidor responsável pelo envio pode consultar o registo MX do domínio da Inês e contactar o servidor de destino através de SMTP, Simple Mail Transfer Protocol. Se o servidor de destino a aceitar para entrega local, a mensagem pode ficar na caixa postal da Inês.",
      "Só depois, quando tiver bateria, a aplicação da Inês vai consultar essa caixa. Os dois telemóveis não precisam de estar ligados ao mesmo tempo. Também não é preciso que o computador da Inês tenha um servidor SMTP à escuta. A entrega entre servidores e a leitura pelo destinatário resolvem problemas distintos.",
    ],
  ),
  s(
    "Uma conversa SMTP",
    [
      table(
        [
          ["Cliente SMTP", "Servidor SMTP"],
          ["", "220 Pronto"],
          ["EHLO origem.example", "250 Olá"],
          ["MAIL FROM:&lt;eu@origem.example&gt;", "250 OK"],
          ["RCPT TO:&lt;ines@destino.example&gt;", "250 OK"],
          ["DATA", "354 Envia o conteúdo"],
          ["Cabeçalhos, linha vazia, texto e fim", "250 Aceite"],
        ],
        [0, 0, 0, 1, 1, 2, 3],
      ),
      row("O servidor de envio é cliente nesta ligação TCP.", 0),
    ],
    [
      "Zoom na conversa entre os dois servidores. O de envio inicia uma ligação TCP para o de destino, normalmente na porta vinte e cinco. Nesta conversa é o cliente. Quem fala primeiro é o servidor de destino, com duzentos e vinte. O cliente apresenta-se com EHLO. Abreviei as respostas para nos concentrarmos nos códigos.",
      "MAIL FROM indica a origem do envelope. RCPT TO indica um destinatário. Podem existir vários comandos destes. Estes endereços orientam a entrega e são distintos das linhas From e To que uma aplicação mostra ao leitor.",
      "Com DATA pedimos para enviar o conteúdo. O trezentos e cinquenta e quatro é autorização para avançar. Ainda não recebemos confirmação de que a mensagem foi aceite.",
      "Depois do conteúdo vem o duzentos e cinquenta. O servidor aceitou a responsabilidade pela mensagem. Não prova que a Inês a leu. E ainda há uma peça por explicar. Como distinguiu o fim do texto?",
    ],
  ),
  q(
    "Um ponto no meio do email",
    [
      row(
        "Em SMTP, um ponto sozinho termina DATA. Como envias as linhas «Olá», «.» e «Até já», por esta ordem?",
      ),
      table(
        [
          ["Texto original", "No fio"],
          ["Olá", "Olá"],
          [".", "<code>..</code>"],
          ["Até já", "Até já"],
          ["fim da mensagem", "<code>.</code>"],
        ],
        [0, 0, 1, 1, 2],
      ),
      row("O emissor duplica o ponto inicial de uma linha de dados.", 1),
      eq("Uma linha só com um ponto termina DATA.", 2),
    ],
    [
      "Imagina que, a meio de um email, escreves uma linha inteira com um único ponto. No modo DATA do SMTP essa linha está reservada. Tenta inventar uma regra que permita mandar o ponto sem o servidor pensar que a mensagem acabou. Já resolvemos um problema parecido nas tramas.",
      "Se a linha dos dados começar por um ponto, o emissor põe outro antes dele. Nesta linha vão dois pontos. O recetor retira o primeiro e recupera o ponto que queríamos enviar. É mais um exemplo de transparência, tal como o byte de escape do laboratório.",
      "Cada linha acaba com dois caracteres de controlo, o retorno do carro e a mudança de linha. É isso que significa CRLF. Depois de «Até já», segue CRLF, ponto, CRLF. Essa linha com um só ponto termina a mensagem. Não foi preciso fechar a ligação TCP. Uma ligação pode servir para enviar outra mensagem. E a fronteira entre segmentos TCP não nos diz onde o texto terminou.",
    ],
  ),
  q(
    "A mesma caixa em dois aparelhos",
    [
      row(
        "A Inês cria a pasta Viagens no portátil. Para a ver no telemóvel, onde deve ficar guardada?",
      ),
      table(
        [
          ["Mecanismo", "Tarefa habitual"],
          ["SMTP", "Transferir a mensagem para outro servidor"],
          ["POP3", "Obter mensagens da caixa de entrada"],
          ["IMAP", "Gerir mensagens e pastas no servidor"],
          ["Webmail", "Usar o navegador para aceder ao serviço"],
        ],
        [1, 1, 1, 2, 2],
      ),
      eq("IMAP mantém as pastas no servidor.", 2),
    ],
    [
      "Temos agora dois aparelhos. Precisamos de manter uma organização comum da caixa de correio. Se a pasta só existir no disco do portátil, o que acontece quando o desligamos? Pensa no sítio onde a Inês precisa de guardar essa informação. Depois damos nome ao protocolo.",
      "SMTP trata da transferência. POP3, Post Office Protocol versão três, permite obter as mensagens da caixa. É possível deixar cópias no servidor. Isso por si só não nos dá o modelo de pastas partilhadas que a Inês pediu.",
      "IMAP, Internet Message Access Protocol, permite gerir as mensagens e as pastas no servidor. Se em vez de uma aplicação dedicada ela usar webmail, o navegador costuma falar HTTPS com o serviço. Isto não impede esse serviço de falar SMTP com outro servidor para enviar correio.",
    ],
  ),
  escolha(
    "Quem recebe o correio?",
    "Para enviar correio por IPv4, já sabes o IP de exemplo.pt. O único MX aponta para mail.exemplo.pt, cujo IP desconheces. Que consulta e protocolo usas a seguir?",
    [
      "A de exemplo.pt · SMTP",
      "A de mail.exemplo.pt · SMTP",
      "A de mail.exemplo.pt · IMAP",
      "A de exemplo.pt · IMAP",
    ],
    "B",
    "O destino indicado pelo MX é mail.exemplo.pt.",
    [
      "A Inês ainda tem o telefone desligado. Seguimos apenas o transporte entre o servidor que envia e o que aceita correio para o domínio dela. Tens dois nomes e dois protocolos à escolha. Combina-os pela ordem em que vão ser usados.",
      "O registo MX já nos disse o nome da máquina que recebe o correio. O endereço da máquina cujo nome é apenas exemplo ponto pê tê não nos garante que lá esteja o mesmo serviço. Precisamos de obter o IPv4 do nome que começa por mail.",
      "Faço uma consulta do tipo A para esse nome e abro a conversa SMTP. É o servidor de envio que faz de cliente nessa conversa. IMAP faria sentido mais tarde, quando a Inês quisesse gerir a caixa de correio.",
    ],
  ),
  s(
    "Um ficheiro, duas ligações",
    [
      row("FTP · File Transfer Protocol · modo passivo do laboratório"),
      clientServer(
        483,
        event(0, 128, "controlo · TCP para a porta 21"),
        event(1, 235, "PASV"),
        event(1, 338, "227 · endereço e porta", true),
        event(2, 438, "dados · nova ligação TCP", false, true),
      ),
      row("No modo passivo, o cliente abre ambas.", 2),
    ],
    [
      "No segundo laboratório queremos descarregar um ficheiro. FTP é o protocolo de transferência de ficheiros. Primeiro o cliente estabelece uma ligação TCP à porta vinte e um do servidor. Por aqui passam comandos e respostas. Depois de o servidor aceitar a identificação do cliente, podemos escolher o modo de transferência.",
      "PASV pede o modo passivo. O servidor prepara uma porta onde vai esperar e responde com o código duzentos e vinte e sete, indicando o endereço e a porta. A mensagem tem seis números. Os quatro primeiros são o endereço. O quinto e o sexto são os dois octetos da porta, por ordem de peso. Quem pode iniciar a outra ligação?",
      "É o cliente que abre a segunda ligação para essa porta. No modo ativo clássico, o sentido da abertura da ligação de dados é o contrário. Repara no cuidado com o verbo abrir. Mesmo que o cliente abra a ligação, num descarregamento os bytes do ficheiro vêm do servidor.",
    ],
  ),
  q(
    "Descodifica a resposta 227",
    [
      row("<code>227 Entering Passive Mode (192,0,2,40,195,81)</code>"),
      fig(
        314,
        "Os quatro primeiros octetos formam o endereço. Os dois últimos formam um número de porta de 16 bits.",
        ...["192", "0", "2", "40", "195", "81"].map((n, i) => {
          const x = 52 + 266 * i,
            c = i < 4 ? "blue" : "orange";
          return box(x, 33, 246, 116, c) + txt(x + 123, 91, n, c, 62);
        }),
        at(
          1,
          txt(565, 235, "endereço IPv4", "blue"),
          txt(1239, 235, "alto", "orange"),
          txt(1505, 235, "baixo", "orange"),
        ),
      ),
      row("IP nos primeiros 4 octetos. Porta = alto × 256 + baixo."),
      eq("195 × 256 + 81 = 50 001", 2),
      eq("192.0.2.40:50001", 2),
    ],
    [
      "Faz uma pausa. Qual é o destino da nova ligação TCP? Tens seis números entre zero e duzentos e cinquenta e cinco. Na resposta a PASV, como é que os transformas no par endereço e porta? Se precisares, escreve os números separados em dois grupos antes de mexer na calculadora.",
      "Os primeiros quatro dão o endereço IPv4. Os últimos dois são os dois octetos de um número de dezasseis bits. Recorda o que fizemos com a base dezasseis. Agora, ao avançar um octeto inteiro, o peso multiplica por dois elevado a oito, ou seja, duzentos e cinquenta e seis.",
      "Multiplico o primeiro dos dois por duzentos e cinquenta e seis, obtenho quarenta e nove mil novecentos e vinte e somo oitenta e um. Fica cinquenta mil e um. O cliente vai contactar essa porta no servidor. A porta vinte e um continua aberta para o controlo.",
    ],
  ),
  q(
    "Onde estão os bytes da foto?",
    [
      clientServer(
        612,
        event(0, 137, "RETR foto.jpg"),
        event(0, 237, "150 · a iniciar transferência", true),
        event(1, 342, "12 000 bytes · ligação de dados", true, true),
        event(1, 445, "fim da ligação de dados", true, true),
        event(2, 550, "226 · transferência concluída", true),
      ),
      row("Se observares só o tráfego da porta 21, vês a imagem?", 0),
    ],
    [
      "A ligação de dados está aberta. O comando RETR pede o ficheiro indicado. Vemos o código cento e cinquenta na ligação de controlo. Se estivesses a ler uma captura filtrada pela porta vinte e um, esperavas encontrar os doze mil bytes logo a seguir?",
      "Os bytes passam na outra ligação. É essa que deves procurar pelo par de endereços e portas que acabaste de reconstruir. A ligação de dados pode fechar quando termina o envio desse ficheiro. A ligação de controlo ainda está disponível.",
      "É no controlo que aparece o duzentos e vinte e seis a confirmar a conclusão. Uma resposta de controlo pode vir dividida por vários segmentos. Lê o fluxo TCP reconstituído. Para ir buscar um segundo ficheiro na mesma sessão, negoceias outra ligação de dados. Ao todo abriste três ligações TCP, uma de controlo e duas de dados.",
    ],
  ),
  escolha(
    "Qual é o primeiro segmento?",
    "FTP passivo. O servidor em 192.0.2.9 responde com 227 (192,0,2,9,16,35). O cliente C reservou a porta 52000 para os dados. Qual é o primeiro SYN da ligação de dados?",
    [
      "C:52000 → servidor:4131",
      "Servidor:4131 → C:52000",
      "C:52000 → servidor:8976",
      "Servidor:8976 → C:52000",
    ],
    "A",
    "16 × 256 + 35 = 4 131. O comando PASV já seguiu pela ligação de controlo.",
    [
      "Vamos encontrar uma única linha numa captura com muito tráfego. O ficheiro vai ser descarregado pelo cliente. Identifica a primeira tentativa de abertura da ligação de dados. Repara que todas as opções usam exatamente os mesmos dois computadores.",
      "Os dois últimos números formam a porta. O dezasseis é a parte alta. Dezasseis vezes duzentos e cinquenta e seis mais trinta e cinco dá quatro mil cento e trinta e um. Se os leres ao contrário, obténs oito mil novecentos e setenta e seis.",
      "No modo passivo é o cliente que inicia a ligação. O SYN sai de cinquenta e dois mil para quatro mil cento e trinta e um. Os dados da fotografia vão atravessar a ligação no sentido contrário. É por isso que a segunda alternativa parece tão plausível.",
    ],
  ),
  q(
    "O que têm em comum?",
    [
      row("HTTP/1.1, FTP e SMTP nas versões que acabámos de usar."),
      opcoes(
        [
          "Abrem sempre duas ligações.",
          "Os comandos podem ser lidos como texto.",
          "Cada pedido é um datagrama UDP.",
        ],
        "B",
        1,
      ),
      row("HTTP/1.1 usa GET, FTP usa RETR e SMTP usa MAIL FROM.", 1),
      row("O conteúdo de uma transferência pode ser binário.", 2),
    ],
    [
      "Nesta pergunta é fácil reconhecer uma afirmação verdadeira para um dos protocolos e esquecer os outros dois. Lê cada opção e procura um contraexemplo na nossa própria sequência de desenhos. Das três, qual sobrevive?",
      "A opção B. Conseguimos ler os comandos das versões que estudámos como texto. A ligação separada para dados é característica do FTP. Nos três exemplos usámos TCP. Não existe a regra de um pedido por datagrama UDP.",
      "O facto de conseguires ler um comando não torna o conteúdo texto. A fotografia podia ser uma sequência de bytes de um ficheiro JPEG. E se estiveres a observar uma ligação cifrada também não vais ler os comandos diretamente na captura. Repara como as condições do enunciado delimitam a resposta.",
    ],
  ),
  q(
    "A fotografia chegou inteira?",
    [
      row("A Inês já recebeu as partes 2 e 3. A primeira perdeu-se."),
      fig(
        410,
        "O TCP guarda as partes adiantadas e só avança a entrega em ordem quando chega a primeira.",
        ...["Receção", "Aplicação"].map((label, i) =>
          txt(0, 104 + 201 * i, label, "ink", 46, "start"),
        ),
        ...[1, 2, 3].map((n, i) => {
          const x = 393 + i * 411,
            c = ["blue", "orange", "green"][i];
          return (
            at(
              i === 0 ? 1 : 0,
              box(x, 44, 380, 120, c),
              txt(x + 190, 104, `Parte ${n}`, c, 54),
            ) +
            at(
              2,
              box(x, 245, 380, 120, c),
              txt(x + 190, 305, `Parte ${n}`, c, 54),
            )
          );
        }),
      ),
      row(
        "No exemplo, a ligação TCP ficou aberta e a retransmissão teve êxito.",
        1,
      ),
      eq("A aplicação lê os bytes pela ordem certa.", 2),
    ],
    [
      "Voltemos à primeira pergunta do vídeo. Já temos ferramentas para uma resposta precisa. As três partes representam agora intervalos sucessivos de bytes do corpo da resposta HTTP. A ligação usa TCP e o recetor guardou as duas partes adiantadas. Pode entregar à aplicação a parte dois antes da um?",
      "O recetor continua a indicar o primeiro byte que lhe falta na confirmação cumulativa. O emissor deteta a perda e volta a enviar. Não disse que houve necessariamente três confirmações duplicadas. Pode ter sido preciso esperar pelo temporizador. Vamos supor que a repetição chegou.",
      "O espaço ficou preenchido e o TCP pode disponibilizar os bytes seguidos, por ordem. O navegador sabe quantos espera neste exemplo pelo comprimento indicado na resposta HTTP. Depois descodifica a fotografia. Na rede houve pacotes, perdas e repetições. À aplicação chegou uma sequência ordenada. Agora vamos misturar os capítulos como se estivéssemos numa prova.",
    ],
  ),
];
