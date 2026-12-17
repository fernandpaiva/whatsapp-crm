using WhatsappCrm.Api.Models;

namespace WhatsappCrm.Api.DTOs;

public record AiAssistResponse(
    string Summary,
    string Intent,
    string SuggestedReply,
    ContactStatus SuggestedStatus);
