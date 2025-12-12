// app.js

// --- КОНФИГУРАЦИЯ КОНТРАКТА ---
// ВСТАВЬТЕ АДРЕС ВАШЕГО КОНТРАКТА ROCK-PAPER-SCISSORS СЮДА
const contractAddress = "0x7289C62C17A798cDd87c914fb7fe4cD293eeC59C"; // ВСТАВЬТЕ АДРЕС
// ВСТАВЬТЕ ABI ВАШЕГО КОНТРАКТА СЮДА
// ВАЖНО: ABI ДОЛЖЕН СОДЕРЖАТЬ ФУНКЦИИ play() И СОБЫТИЯ ИГРЫ (например, GamePlayed)
const abi = [
	{
		"anonymous": false,
		"inputs": [
			{
				"indexed": true,
				"internalType": "address",
				"name": "player",
				"type": "address"
			},
			{
				"indexed": false,
				"internalType": "uint8",
				"name": "playerMove",
				"type": "uint8"
			},
			{
				"indexed": false,
				"internalType": "uint8",
				"name": "contractMove",
				"type": "uint8"
			},
			{
				"indexed": false,
				"internalType": "uint8",
				"name": "result",
				"type": "uint8"
			}
		],
		"name": "GamePlayed",
		"type": "event"
	},
	{
		"inputs": [
			{
				"internalType": "uint8",
				"name": "_playerMove",
				"type": "uint8"
			}
		],
		"name": "play",
		"outputs": [],
		"stateMutability": "nonpayable",
		"type": "function"
	}
];

// Настройки Web3
const provider = new ethers.providers.Web3Provider(window.ethereum);
let signer;
let contract;

// Константы для ходов и результатов
const moves = ["Rock (🪨)", "Paper (📄)", "Scissors (✂️)"];
const results = ["Draw 🤝", "Win 🎉", "Lose 😢"];
const resultClasses = ["result-draw", "result-win", "result-lose"]; // Для стилизации истории

document.addEventListener('DOMContentLoaded', () => {
    // Обновляем отображение адреса контракта
    document.getElementById("contractAddressDisplay").innerText = `Contract: ${contractAddress.substring(0, 6)}...${contractAddress.substring(contractAddress.length - 4)}`;
});


// --- ФУНКЦИИ ПОДКЛЮЧЕНИЯ ---

/**
 * Подключает кошелек пользователя (MetaMask)
 */
async function connectWallet() {
    if (typeof window.ethereum === 'undefined') {
        alert("MetaMask is not installed. Please install it to play.");
        return;
    }

    try {
        const accounts = await provider.send("eth_requestAccounts", []);
        const account = accounts[0];
        
        document.getElementById("accountStatus").innerText = "Status: Connected";
        document.getElementById("accountAddress").innerText = account;
        document.getElementById("connectWalletBtn").style.display = 'none';

        signer = provider.getSigner(account);
        getContract();
        loadGameHistory(); // Загружаем историю после подключения
        
    } catch (error) {
        console.error("Connection failed:", error);
        document.getElementById("accountStatus").innerText = "Status: Connection Denied";
        document.getElementById("accountAddress").innerText = "";
    }
}

/**
 * Инициализирует объект контракта
 */
function getContract() {
    contract = new ethers.Contract(contractAddress, abi, signer);
    console.log("Contract connected:", contract);
}


// --- ФУНКЦИИ ИГРЫ ---

/**
 * Вызывает функцию play() в смарт-контракте
 * @param {number} move - 0: Rock, 1: Paper, 2: Scissors
 */
async function play(move) {
    if (!contract) {
        document.getElementById("gameStatus").innerText = "Please connect wallet first.";
        return;
    }

    try {
        document.getElementById("gameStatus").innerText = `Sending transaction: playing ${moves[move]}... (Check MetaMask)`;
        
        // Вызов функции play с выбранным ходом
        const txResponse = await contract.play(move);
        
        document.getElementById("gameStatus").innerText = `Transaction sent! Hash: ${txResponse.hash}. Waiting for confirmation...`;
        
        // Ждем подтверждения транзакции
        const txReceipt = await txResponse.wait();
        
        document.getElementById("gameStatus").innerText = `Transaction confirmed! Block: ${txReceipt.blockNumber}`;
        
        // После успешной транзакции загружаем историю, чтобы увидеть новый результат
        loadGameHistory(); 

    } catch (error) {
        console.error("Game failed:", error);
        document.getElementById("gameStatus").innerText = `Error: Transaction failed. ${error.code || error.message}`;
    }
}


/**
 * Загружает историю игр, фильтруя события GamePlayed.
 */
async function loadGameHistory() {
    const historyList = document.getElementById("gameHistoryList");

    if (!contract || !signer) {
        historyList.innerHTML = '<li>Connect wallet to view history.</li>';
        return;
    }

    historyList.innerHTML = '<li>Loading history...</li>';

    try {
        // 1. Асинхронно получаем адрес подписанта (обязательно await!)
        const userAddress = await signer.getAddress(); 
        
        // 2. Создаем фильтр, используя уже полученную СТРОКУ адреса (userAddress)
        const filter = contract.filters.GamePlayed(userAddress); 
        
       const latestBlock = await provider.getBlockNumber(); 
        // Начинаем поиск не с 0, а с последних N блоков (например, 50 000)
        const startBlock = latestBlock > 50000 ? latestBlock - 50000 : 0; 
        
        // Получаем события GamePlayed в ограниченном диапазоне
        const events = await contract.queryFilter(filter, startBlock, "latest"); 
        
       if (events.length === 0) {
            historyList.innerHTML = '<li>No games played yet! (Searched since block ' + startBlock + ')</li>';
            return;
        }

        // Обрабатываем события в обратном порядке (самые новые сверху)
        historyList.innerHTML = '';
        events.reverse().forEach(event => {
            const playerMove = event.args.playerMove;
            const contractMove = event.args.contractMove;
            const result = event.args.result; // 0: Draw, 1: Win, 2: Lose
            
            const listItem = document.createElement('li');
            listItem.className = resultClasses[result];
            listItem.innerHTML = `
                **You ${results[result]}**! <br>
                Your Move: **${moves[playerMove]}** | Contract Move: **${moves[contractMove]}** <br>
                Block: ${event.blockNumber}
            `;
            historyList.appendChild(listItem);
        });

    } catch (error) {
        console.error("Failed to load history:", error);
        historyList.innerHTML = `<li>Error loading history: ${error.message}. Попробуйте обновить страницу или повторить попытку.</li>`;
    }
}
