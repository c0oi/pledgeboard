// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PledgeBoard {
    struct Pledge {
        address creator;
        string commitment;
        string category;
        uint256 stake;
        uint256 deadline;
        bool fulfilled;
        bool slashed;
        address validator;
        uint256 createdAt;
    }

    Pledge[] public pledges;
    mapping(address => uint256[]) private myPledges;
    mapping(address => uint256[]) private validating;

    function make(string calldata commitment, string calldata category, uint256 durationDays, address validator) external payable returns (uint256) {
        require(msg.value > 0, "Stake required");
        require(validator != msg.sender, "Self validate");
        uint256 id = pledges.length;
        pledges.push(Pledge(msg.sender, commitment, category, msg.value, block.timestamp + durationDays * 1 days, false, false, validator, block.timestamp));
        myPledges[msg.sender].push(id);
        validating[validator].push(id);
        return id;
    }

    function fulfill(uint256 id) external {
        Pledge storage p = pledges[id];
        require(p.validator == msg.sender, "Not validator");
        require(block.timestamp <= p.deadline, "Expired");
        require(!p.fulfilled && !p.slashed, "Done");
        p.fulfilled = true;
        payable(p.creator).transfer(p.stake);
    }

    function slash(uint256 id) external {
        Pledge storage p = pledges[id];
        require(p.validator == msg.sender, "Not validator");
        require(block.timestamp > p.deadline, "Not expired");
        require(!p.fulfilled && !p.slashed, "Done");
        p.slashed = true;
        payable(msg.sender).transfer(p.stake);
    }

    function getPledge(uint256 id) external view returns (Pledge memory) { return pledges[id]; }
    function getMyPledges() external view returns (uint256[] memory) { return myPledges[msg.sender]; }
    function getValidating() external view returns (uint256[] memory) { return validating[msg.sender]; }
    function totalPledges() external view returns (uint256) { return pledges.length; }
}
