from .gemini_client import generate_text

def answer_general_query(prompt: str, history: list | None = None) -> str:
    """
    Answer any general text query without requiring files or documents,
    in a comprehensive ChatGPT / Gemini style.
    """
    system_instruction = (
        "You are a helpful AI assistant like ChatGPT and Gemini. "
        "Provide comprehensive, well-structured answers using headings, bullet points, and tables. "
        "Whenever the user asks for a diagram, flowchart, hierarchy, mind-map, graph, or process mapping, "
        "include a valid Mermaid diagram inside a ```mermaid ... ``` code block."
    )

    context_lines = []
    if history:
        for msg in history[-6:]:
            role = "User" if msg.get("role") == "user" else "Assistant"
            content = msg.get("content", "")
            if content:
                context_lines.append(f"{role}: {content}")

    context_block = "\n".join(context_lines)
    full_prompt = (
        f"{system_instruction}\n\n"
        f"Conversation so far:\n{context_block}\n\n"
        f"User: {prompt}\nAssistant:"
    )
    return generate_text(full_prompt)
